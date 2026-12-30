'use client';

import type { ClaimView } from '@porden/contracts/delivery-claims';
import { createPordenClient } from '@porden/sdk/delivery';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import ClaimPhoto from '../../../../claim-photo';
import { photoUploadBody } from '../../../../claim-photo-file';
import {
  agentFailureText,
  proposeClaimAction,
  submitClaimProposal,
  type ClaimTask,
} from '../../../../claims-agent';
import { createMerchantClaimsClient } from '../../../../claims-client';
import ClaimsSession from '../../../../claims-session';
import { withVisitorKey } from '../../../../key-dialog';
import ModelAccess from '../../../../model-access';
import { loadAgent } from '../agent';
import {
  ALL_FIELDS,
  failureText,
  FIELD_LABEL,
  isSignedOut,
  refusalText,
  resolutionText,
  statusLine,
  when,
} from '../copy';
import { PhotoField } from '../photo-field';
import { checkReceipt, History, type Check } from './receipts';
import { SendCase, type SentCase } from './send-case';

type Handoff = ClaimView['handoff'];

type Load =
  | { state: 'loading' }
  | { state: 'signed_out' }
  | { state: 'error'; message: string }
  | { state: 'ready'; view: ClaimView; courierOrigin: string };

type Act =
  | { state: 'idle' }
  | { state: 'working'; text: string }
  | { state: 'result'; tone: 'ok' | 'info' | 'refused' | 'error'; title: string; text: string }
  | { state: 'unknown'; operationId?: string; checking: boolean; text: string };

const CLOSED = ['completed', 'failed', 'rejected', 'cancelled'];
const REFRESH_MS = 5_000;

function caseSent(handoff: Handoff) {
  return (
    handoff.acceptedVersion !== null &&
    handoff.executions.some(
      (item) => item.version === handoff.acceptedVersion && item.status === 'completed',
    )
  );
}
function canSendCase(handoff: Handoff) {
  return handoff.status === 'accepted' && handoff.acceptedVersion !== null && !caseSent(handoff);
}
// While the next move belongs to the courier or the approver, the page keeps itself current.
function waitsOnOthers(handoff: Handoff) {
  return (
    !CLOSED.includes(handoff.status) &&
    handoff.clarifications.every((item) => item.response !== undefined) &&
    !canSendCase(handoff)
  );
}

export default function Status({ handoffId }: { handoffId: string }) {
  const [client] = useState(() => createMerchantClaimsClient());
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [tick, setTick] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [stale, setStale] = useState(false);
  const [act, setAct] = useState<Act>({ state: 'idle' });
  const [answer, setAnswer] = useState('');
  const [photoFile, setPhotoFile] = useState<File | undefined>();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [checks, setChecks] = useState<ReadonlyMap<string, Check>>(new Map());
  const [photoRead, setPhotoRead] = useState<
    { handoffId: string; tick: number; stored: boolean } | undefined
  >(undefined);
  const [sentCase, setSentCase] = useState<SentCase | undefined>(undefined);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const [view, courierOrigin] = await Promise.all([
          client.claim(handoffId),
          client.peerOrigin(),
        ]);
        if (!active) return;
        setStale(false);
        setLoad({ state: 'ready', view, courierOrigin });
      } catch (error) {
        if (!active) return;
        // A background refresh that fails keeps the last claim on screen and says it is out of date.
        setStale(true);
        setLoad((previous) => {
          if (previous.state === 'ready') return previous;
          return isSignedOut(error)
            ? { state: 'signed_out' }
            : { state: 'error', message: failureText(error) };
        });
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [client, handoffId, tick, refresh]);

  useEffect(() => {
    if (load.state !== 'loading') titleRef.current?.focus();
  }, [load.state]);
  useEffect(() => {
    if (act.state === 'result' || act.state === 'unknown') resultRef.current?.focus();
  }, [act]);

  // What was shared and the courier's case receipt are read back from the transfer this browser
  // tab started, if there was one.
  const acceptedVersion = load.state === 'ready' ? load.view.handoff.acceptedVersion : null;
  useEffect(() => {
    if (acceptedVersion === null) return;
    let id: string | null = null;
    try {
      id = sessionStorage.getItem(`porden-claim-transfer:${handoffId}:${acceptedVersion}`);
    } catch {
      id = null;
    }
    if (!id) return;
    let active = true;
    createPordenClient()
      .getTransfer(id)
      .then((draft) => {
        if (active && draft.status === 'accepted' && draft.receipt)
          setSentCase({ receipt: draft.receipt, approvedFields: draft.approvedFields });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [handoffId, acceptedVersion, tick]);

  const completion =
    load.state === 'ready'
      ? load.view.handoff.receipts.find((receipt) => receipt.action === 'completed')
      : undefined;
  const completionId = completion?.receiptId;
  const receiptKey =
    load.state === 'ready'
      ? load.view.handoff.receipts.map((receipt) => receipt.receiptId).join(',')
      : '';
  const receiptsRef = useRef<Handoff['receipts']>([]);
  useEffect(() => {
    if (load.state === 'ready') receiptsRef.current = load.view.handoff.receipts;
  }, [load]);
  // Receipts are checked as soon as they arrive, so the page can say whether each signature is valid.
  useEffect(() => {
    if (receiptKey.length === 0) return;
    let active = true;
    const run = async () => {
      for (const receipt of receiptsRef.current) {
        if (!active) return;
        setChecks((previous) => new Map(previous).set(receipt.receiptId, { state: 'checking' }));
        const result = await checkReceipt(receipt.signedReceipt);
        if (!active) return;
        setChecks((previous) => new Map(previous).set(receipt.receiptId, result));
        if (result.state === 'not_checked') return;
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [receiptKey]);

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/claims/${encodeURIComponent(handoffId)}/photo`)
      .then(function readPhoto(response) {
        if (!active) return;
        setPhotoRead({
          handoffId,
          tick,
          stored: response.ok && (response.headers.get('content-type') ?? '').startsWith('image/'),
        });
      })
      .catch(function photoUnread() {
        if (active) setPhotoRead(undefined);
      });
    return function stop() {
      active = false;
    };
  }, [handoffId, tick, refresh]);

  function reload() {
    setLoad({ state: 'loading' });
    setTick((value) => value + 1);
  }

  // A success message describes the claim as it was then. It goes when the other side moves the claim.
  const status = load.state === 'ready' ? load.view.handoff.status : undefined;
  const seenStatus = useRef<string | undefined>(undefined);
  useEffect(() => {
    const moved = seenStatus.current !== undefined && status !== undefined;
    seenStatus.current = status;
    if (moved)
      setAct((current) =>
        current.state === 'result' && current.tone === 'ok' ? { state: 'idle' } : current,
      );
  }, [status]);

  const busy = act.state === 'working' || act.state === 'unknown';

  async function checkOperation(operationId: string) {
    setAct({
      state: 'unknown',
      operationId,
      checking: true,
      text: 'Checking what the server recorded. You cannot make new changes until the outcome is known.',
    });
    try {
      await client.operation(operationId);
      setAct({
        state: 'result',
        tone: 'ok',
        title: 'Outcome confirmed',
        text: 'The server recorded the result. This page reloaded the claim.',
      });
      reload();
    } catch {
      setAct({
        state: 'unknown',
        operationId,
        checking: false,
        text: 'The server did not confirm the outcome yet. Check again. Nothing is sent again automatically.',
      });
    }
  }

  async function runAgent(task: ClaimTask) {
    setAct({ state: 'working', text: 'The assistant is preparing a reply…' });
    try {
      const { agent, turn } = await withVisitorKey(async () => {
        const loaded = await loadAgent();
        return {
          agent: loaded,
          turn: await proposeClaimAction(loaded.engine, loaded.actionBindings, task),
        };
      });
      if (turn.kind === 'none') {
        setAct({
          state: 'result',
          tone: turn.reason === 'INVALID_OUTPUT' ? 'error' : 'info',
          title:
            turn.reason === 'INVALID_OUTPUT' ? 'No valid reply' : 'The assistant has a question',
          text: turn.text,
        });
        return;
      }
      if (turn.kind === 'invalid') {
        setAct({
          state: 'result',
          tone: 'error',
          title: 'No valid reply',
          text: 'The assistant could not prepare a valid action. Nothing was sent. Try again.',
        });
        return;
      }
      setAct({ state: 'working', text: 'Waiting for your review in the dialog…' });
      const outcome = await submitClaimProposal(agent.engine, turn);
      if (outcome.status === 'succeeded') {
        setAnswer('');
        setAct({
          state: 'result',
          tone: 'ok',
          title: 'Sent',
          text: 'The server accepted this. This page reloaded the claim.',
        });
        reload();
      } else if (outcome.status === 'refused') {
        setAct({
          state: 'result',
          tone: 'refused',
          title: 'Refused',
          text: refusalText(outcome.code),
        });
      } else if (outcome.status === 'cancelled') {
        setAct({
          state: 'result',
          tone: 'info',
          title: 'Cancelled',
          text: 'You cancelled in the review dialog. Nothing changed. Your answer is still in the box.',
        });
      } else if (outcome.operationId) {
        await checkOperation(outcome.operationId);
      } else {
        setAct({
          state: 'unknown',
          checking: false,
          text: 'The outcome is not known. Reload the claim to see what the server recorded. Nothing is sent again automatically.',
        });
      }
    } catch (error) {
      setAct({
        state: 'result',
        tone: 'error',
        title: 'Not sent',
        text: `${agentFailureText(error)} Nothing was sent. Your answer is still in the box.`,
      });
    }
  }

  async function cancelClaim(version: number) {
    const requestId = crypto.randomUUID();
    setConfirmCancel(false);
    setAct({ state: 'working', text: 'Cancelling the claim…' });
    try {
      await client.cancel(handoffId, { requestId, version });
      setAct({
        state: 'result',
        tone: 'ok',
        title: 'Claim cancelled',
        text: 'The server recorded the cancellation.',
      });
      reload();
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
      // A write that failed in transit, or whose answer could not be read, may still have happened.
      if (code === 'OUTCOME_UNKNOWN' || code === 'INVALID_RESPONSE') {
        await checkOperation(requestId);
      } else {
        setAct({
          state: 'result',
          tone: 'refused',
          title: 'Not cancelled',
          text: failureText(error),
        });
      }
    }
  }

  const waiting = load.state === 'ready' && waitsOnOthers(load.view.handoff) && !busy;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setRefresh((value) => value + 1);
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [waiting]);

  if (load.state === 'loading') {
    return (
      <section className="claims-page" aria-live="polite" aria-busy="true">
        <h1 ref={titleRef} tabIndex={-1}>
          Your order
        </h1>
        <p role="status">Loading your claim…</p>
      </section>
    );
  }

  if (load.state === 'signed_out') {
    return (
      <section className="claims-page">
        <h1 ref={titleRef} tabIndex={-1}>
          Your claim
        </h1>
        <ClaimsSession onStarted={reload} />
      </section>
    );
  }

  if (load.state === 'error') {
    return (
      <section className="claims-page" aria-live="polite">
        <h1 ref={titleRef} tabIndex={-1}>
          This page could not load the claim
        </h1>
        <p className="notice danger" role="alert">
          {load.message}
        </p>
        <button type="button" className="secondary" onClick={reload}>
          Try again
        </button>
      </section>
    );
  }

  const { view, courierOrigin } = load;
  const { handoff } = view;
  const completionCheck = completionId ? checks.get(completionId) : undefined;
  const open = handoff.clarifications.filter((item) => item.response === undefined);
  const reserved = handoff.executions.some((item) => item.status === 'reserved');
  const sent = caseSent(handoff);
  const canSend = canSendCase(handoff);
  const closed = CLOSED.includes(handoff.status);
  const refusalReason = handoff.receipts.find((item) => item.action === 'rejected')?.note;
  const accepted = view.versions.find((item) => item.version === handoff.acceptedVersion);
  const pending = handoff.revisions.find((item) => item.id === handoff.pendingRevisionId);
  const offered =
    view.versions.find((item) => item.version === pending?.proposedVersion)?.parameters ??
    view.current;
  const courierTurn =
    waitsOnOthers(handoff) && handoff.status !== 'draft' && handoff.status !== 'awaiting_approval';
  const photoStored =
    photoRead?.handoffId === handoffId && photoRead.tick === tick ? photoRead.stored : undefined;
  const cancel =
    !closed && !sent ? (
      confirmCancel ? (
        <div className="claims-cancel">
          <p>Cancel this claim? The courier will not review it any further.</p>
          <div className="actions">
            <button
              type="button"
              disabled={busy}
              onClick={() => void cancelClaim(handoff.currentVersion)}
            >
              Confirm cancellation
            </button>
            <button type="button" className="secondary" onClick={() => setConfirmCancel(false)}>
              Keep claim
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => setConfirmCancel(true)}
        >
          Cancel claim
        </button>
      )
    ) : null;

  return (
    <section className="claims-page">
      <h1 ref={titleRef} tabIndex={-1}>
        Order {view.current.claim.orderReference}
      </h1>
      <p className="claims-status">{statusLine(handoff, completionCheck?.state === 'valid')}</p>
      <p className="hint">
        {resolutionText(view.current.resolution)} · version {handoff.currentVersion} · updated{' '}
        {when(handoff.updatedAt)}
      </p>
      <ClaimPhoto src={`/api/v1/claims/${encodeURIComponent(handoffId)}/photo`} />
      {stale && waiting && (
        <p className="hint" role="status">
          This page could not refresh. It will try again.
        </p>
      )}

      {open.map((item) => (
        <div className="claims-step" key={item.id}>
          <h2>Answer the courier</h2>
          <p>{item.reason}</p>
          <p className="hint">
            Needed: {item.missingInformation.map((entry) => entry.replaceAll('_', ' ')).join(', ')}.
            Attach the photo, then say what it shows.
          </p>
          {item.missingInformation.some((entry) => entry.startsWith('photo_of_damage')) && (
            <PhotoField id="clarify-photo" disabled={busy} onChange={setPhotoFile} />
          )}
          <label htmlFor="answer">Your answer</label>
          <textarea
            id="answer"
            rows={4}
            maxLength={4000}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
          />
          <div className="actions">
            <button
              type="button"
              disabled={
                busy ||
                answer.trim().length === 0 ||
                (item.missingInformation.some((entry) => entry.startsWith('photo_of_damage')) &&
                  !photoFile)
              }
              onClick={() =>
                void (async () => {
                  if (photoFile) {
                    try {
                      await client.uploadPhoto(await photoUploadBody(photoFile, handoffId));
                      setPhotoFile(undefined);
                    } catch {
                      setAct({
                        state: 'result',
                        tone: 'error',
                        title: 'Not sent',
                        text: 'The photo could not be saved. Use a JPEG, PNG or WebP under 1 MB. Nothing was sent.',
                      });
                      return;
                    }
                  }
                  await runAgent({
                    task: 'answer_clarification',
                    customerMessage: answer.trim(),
                    handoffId,
                    version: handoff.currentVersion,
                    clarification: {
                      id: item.id,
                      missingInformation: item.missingInformation,
                      reason: item.reason,
                    },
                  });
                })()
              }
            >
              {act.state === 'working' ? 'Working…' : 'Send answer'}
            </button>
            {cancel}
          </div>
        </div>
      ))}

      {handoff.status === 'rejected' && refusalReason && (
        <div className="claims-step">
          <h2>Why the courier refused</h2>
          <p>{refusalReason}</p>
        </div>
      )}

      {handoff.status === 'awaiting_approval' && (
        <div className="claims-step">
          <h2>Counter-offer: {resolutionText(offered.resolution)}</h2>
          <p>
            Shop staff decide this exact version on the{' '}
            <Link href={`/office/${encodeURIComponent(handoffId)}`}>approvals</Link> page. This page
            updates when they decide.
          </p>
          {cancel}
        </div>
      )}

      {canSend && (
        <SendCase
          handoffId={handoffId}
          version={handoff.acceptedVersion ?? handoff.currentVersion}
          courierOrigin={courierOrigin}
          executionReserved={reserved}
          cancel={cancel}
          onSent={setSentCase}
          onChanged={reload}
        />
      )}

      {courierTurn && (
        <div className="claims-step">
          <h2>Continue on the courier site</h2>
          <p>
            {sent
              ? 'The courier completes the claim on its own site.'
              : 'The courier reviews this claim on its own site.'}{' '}
            This page updates when it does.
          </p>
          <p>
            <a
              href={`${courierOrigin}/desk/${encodeURIComponent(handoffId)}`}
              target="_blank"
              rel="noreferrer"
            >
              Open this claim on the courier site (new tab)
            </a>
          </p>
          {cancel}
        </div>
      )}

      {cancel &&
        open.length === 0 &&
        !canSend &&
        handoff.status !== 'awaiting_approval' &&
        !courierTurn && <div className="claims-step">{cancel}</div>}

      {handoff.status === 'completed' && (
        <div className="claims-step">
          <h2>
            {accepted ? `Agreed: ${resolutionText(accepted.parameters.resolution)}` : 'Completed'}
          </h2>
          <p role="status">
            {completionCheck?.state === 'valid' &&
              'The courier signed its completion receipt, and this site verified the signature.'}
            {completionCheck?.state === 'invalid' && (
              <span className="claims-invalid">
                The courier’s completion receipt is not valid. Do not rely on it.
              </span>
            )}
            {completionCheck?.state === 'not_checked' &&
              `${completionCheck.message} Reload this page to try again.`}
            {(!completionCheck || completionCheck.state === 'checking') &&
              'Verifying the courier’s completion receipt…'}
          </p>
          <p>
            <Link href="/">Report another problem</Link>
          </p>
        </div>
      )}

      <div aria-live="polite" className="claims-live">
        {act.state === 'working' && <p role="status">{act.text}</p>}
        {act.state === 'result' && (
          <div className={`notice claims-result ${act.tone}`}>
            <h2 ref={resultRef} tabIndex={-1}>
              {act.title}
            </h2>
            <p>{act.text}</p>
          </div>
        )}
        {act.state === 'unknown' && (
          <div className="notice claims-result info">
            <h2 ref={resultRef} tabIndex={-1}>
              Checking
            </h2>
            <p>{act.text}</p>
            {act.operationId && !act.checking && (
              <button
                type="button"
                className="secondary"
                onClick={() => void checkOperation(act.operationId ?? '')}
              >
                Check again
              </button>
            )}
            {!act.operationId && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setAct({ state: 'idle' });
                  reload();
                }}
              >
                Reload the claim
              </button>
            )}
          </div>
        )}
      </div>

      {sent && (
        <section className="claims-section" aria-labelledby="sent-title">
          <h2 id="sent-title">Sent to the courier</h2>
          {sentCase ? (
            <ul className="claims-rows">
              <li>
                <span>Shared</span>
                <span className="end">
                  {ALL_FIELDS.filter((field) => sentCase.approvedFields.includes(field))
                    .map((field) => FIELD_LABEL[field])
                    .join(', ')}
                </span>
              </li>
              <li>
                <span>Not shared</span>
                <span className="end">
                  {ALL_FIELDS.filter((field) => !sentCase.approvedFields.includes(field))
                    .map((field) => FIELD_LABEL[field])
                    .join(', ') || 'Nothing'}
                </span>
              </li>
            </ul>
          ) : (
            <p>The courier has the case.</p>
          )}
        </section>
      )}

      <History
        handoff={handoff}
        versions={view.versions}
        photoStored={photoStored}
        checks={checks}
      />

      {view.versions.length > 1 && (
        <section className="claims-section" aria-labelledby="versions-title">
          <h2 id="versions-title">Versions</h2>
          <ol className="claims-rows">
            {view.versions.map((item) => (
              <li key={item.version}>
                <span>
                  Version {item.version}: {resolutionText(item.parameters.resolution)}
                </span>
                <span className="end">
                  {[
                    item.version === handoff.currentVersion ? 'current' : '',
                    item.version === handoff.acceptedVersion ? 'accepted' : '',
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="claims-more">
        <ModelAccess />
        <details>
          <summary>Details</summary>
          <dl>
            <div>
              <dt>Claim ID</dt>
              <dd>
                <code>{handoff.id}</code>
              </dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{handoff.status}</dd>
            </div>
          </dl>
        </details>
      </div>
    </section>
  );
}
