'use client';

import type {
  AllowedDecision,
  ClaimEvaluation,
  ClaimInboxItem,
  ClaimStage,
} from '@porden/contracts/delivery-claims';
import { PordenError } from '@porden/sdk';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import ClaimPhoto from '../../../../claim-photo';
import {
  agentFailureText,
  proposeClaimAction,
  submitClaimProposal,
  type ClaimTask,
} from '../../../../claims-agent';
import { createCourierClaimsClient } from '../../../../claims-client';
import ClaimsSession from '../../../../claims-session';
import { withVisitorKey } from '../../../../key-dialog';
import ModelAccess from '../../../../model-access';
import { loadAgent } from '../agent';
import {
  DECISION_TEXT,
  failureText,
  FINDING_TEXT,
  isSignedOut,
  refusalText,
  resolutionText,
  STAGE_NOTE,
  when,
} from '../copy';

type Evaluation =
  | { state: 'none' }
  | { state: 'ready'; value: ClaimEvaluation }
  | { state: 'error' };

type Load =
  | { state: 'loading' }
  | { state: 'signed_out' }
  | { state: 'error'; message: string }
  | { state: 'missing' }
  | { state: 'ready'; item: ClaimInboxItem; evaluation: Evaluation; merchantOrigin: string };

// What the last action did. `unknown` keeps every write disabled until the outcome is read back.
type Action =
  | { state: 'idle' }
  | { state: 'working'; text: string }
  | { state: 'result'; tone: 'ok' | 'info' | 'refused' | 'error'; title: string; text: string }
  | { state: 'unknown'; operationId?: string; checking: boolean; text: string };

const REFRESH_MS = 5_000;
// While the next move belongs to the merchant, the page keeps itself current.
const WAITING: readonly ClaimStage[] = [
  'waiting_for_customer',
  'waiting_for_merchant_approval',
  'waiting_for_execution',
];
// The next step on the shop site, for each stage where the courier has nothing to do.
const NEXT_ON_SHOP: Partial<Record<ClaimStage, string>> = {
  waiting_for_customer: 'The customer answers the question there. This page updates when they do.',
  waiting_for_merchant_approval:
    'Shop staff decide the new terms there. This page updates when they do.',
  waiting_for_execution: 'The customer sends the case from there. This page updates when they do.',
  closed: 'The customer sees the outcome of this claim on the shop site.',
};
const DECISION_ORDER: readonly AllowedDecision['decision'][] = [
  'accept',
  'clarify',
  'counter',
  'reject',
];
const ADAPTER_NOTE = 'Nothing was sent.';

export default function Review({ handoffId }: { handoffId: string }) {
  const [client] = useState(() => createCourierClaimsClient());
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [action, setAction] = useState<Action>({ state: 'idle' });
  const [note, setNote] = useState('');
  const [tick, setTick] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [stale, setStale] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const [found, merchantOrigin] = await Promise.all([
          client.claim(handoffId),
          client.peerOrigin(),
        ]);
        let evaluation: Evaluation = { state: 'none' };
        if (found.stage === 'review') {
          evaluation = await client
            .evaluation(handoffId)
            .then((value): Evaluation => ({ state: 'ready', value }))
            .catch((): Evaluation => ({ state: 'error' }));
        }
        if (!active) return;
        setStale(false);
        setLoad({ state: 'ready', item: found, evaluation, merchantOrigin });
      } catch (error) {
        if (!active) return;
        // A background refresh that fails keeps the last claim on screen and says it is out of date.
        setStale(true);
        setLoad((previous) => {
          if (previous.state === 'ready') return previous;
          if (error instanceof PordenError && error.status === 404) return { state: 'missing' };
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

  function reload() {
    setLoad({ state: 'loading' });
    setTick((value) => value + 1);
  }

  useEffect(() => {
    if (load.state !== 'loading') titleRef.current?.focus();
  }, [load.state]);

  // A success message describes the claim as it was then. It goes when the other side moves the claim.
  const loadedStage = load.state === 'ready' ? load.item.stage : undefined;
  const seenStage = useRef<string | undefined>(undefined);
  useEffect(() => {
    const moved = seenStage.current !== undefined && loadedStage !== undefined;
    seenStage.current = loadedStage;
    if (moved)
      setAction((current) =>
        current.state === 'result' && current.tone === 'ok' ? { state: 'idle' } : current,
      );
  }, [loadedStage]);

  // A new result takes focus, so a screen reader reads it.
  useEffect(() => {
    if (action.state === 'result' || action.state === 'unknown') resultRef.current?.focus();
  }, [action]);

  const busy = action.state === 'working' || action.state === 'unknown';

  async function checkOperation(operationId: string) {
    setAction({
      state: 'unknown',
      operationId,
      checking: true,
      text: 'Checking what the server recorded. You cannot make new changes until the outcome is known.',
    });
    try {
      await client.operation(operationId);
      setAction({
        state: 'result',
        tone: 'ok',
        title: 'Outcome confirmed',
        text: 'The server recorded the result. This page reloaded the claim.',
      });
      reload();
    } catch {
      setAction({
        state: 'unknown',
        operationId,
        checking: false,
        text: 'The server did not confirm the outcome yet. Check again. Nothing is sent again automatically.',
      });
    }
  }

  async function runAgent(task: ClaimTask) {
    setAction({ state: 'working', text: 'Preparing a proposal…' });
    let turn: Awaited<ReturnType<typeof proposeClaimAction>>;
    let agent: Awaited<ReturnType<typeof loadAgent>>;
    try {
      ({ agent, turn } = await withVisitorKey(async () => {
        const loaded = await loadAgent();
        return {
          agent: loaded,
          turn: await proposeClaimAction(loaded.engine, loaded.actionBindings, task),
        };
      }));
    } catch (error) {
      setAction({
        state: 'result',
        tone: 'error',
        title: 'Not sent',
        text: `${agentFailureText(error)} ${ADAPTER_NOTE}`,
      });
      return;
    }
    if (turn.kind === 'none') {
      setAction({
        state: 'result',
        tone: turn.reason === 'INVALID_OUTPUT' ? 'error' : 'info',
        title:
          turn.reason === 'INVALID_OUTPUT' ? 'No valid proposal' : 'The assistant has a question',
        text: turn.text,
      });
      return;
    }
    if (turn.kind === 'invalid') {
      setAction({
        state: 'result',
        tone: 'error',
        title: 'No valid proposal',
        text: `The assistant could not prepare a valid action. ${ADAPTER_NOTE} Try again.`,
      });
      return;
    }
    // The action's arguments include `decision` (courier_claim_decision in actions.js). Completing
    // is only for the complete task, and a review never completes.
    if ((turn.arguments.decision === 'complete') !== (task.task === 'complete_claim')) {
      setAction({
        state: 'result',
        tone: 'error',
        title: 'No valid proposal',
        text: `The assistant proposed a decision that is not valid for this step. ${ADAPTER_NOTE} Try again.`,
      });
      return;
    }
    setAction({ state: 'working', text: 'Waiting for your review in the dialog…' });
    try {
      const outcome = await submitClaimProposal(agent.engine, turn);
      if (outcome.status === 'succeeded') {
        setAction({
          state: 'result',
          tone: 'ok',
          title: 'Sent',
          text: 'The server accepted this. This page reloaded the claim.',
        });
        reload();
      } else if (outcome.status === 'refused') {
        setAction({
          state: 'result',
          tone: 'refused',
          title: 'Refused',
          text: refusalText(outcome.code),
        });
      } else if (outcome.status === 'cancelled') {
        setAction({
          state: 'result',
          tone: 'info',
          title: 'Cancelled',
          text: 'You cancelled in the review dialog. Nothing changed.',
        });
      } else if (outcome.operationId) {
        await checkOperation(outcome.operationId);
      } else {
        setAction({
          state: 'unknown',
          checking: false,
          text: 'The outcome is not known. Reload the claim to see what the server recorded. Nothing is sent again automatically.',
        });
      }
    } catch {
      setAction({
        state: 'unknown',
        checking: false,
        text: 'The outcome is not known. Reload the claim to see what the server recorded. Nothing is sent again automatically.',
      });
    }
  }

  async function recover() {
    setAction({ state: 'working', text: 'Recovering the execution…' });
    try {
      const result = await client.recoverExecutions(handoffId);
      const text =
        result.recovered.length === 0
          ? 'The server found no interrupted execution. Nothing changed.'
          : result.recovered
              .map((item) =>
                item.outcome === 'completed'
                  ? `Execution completed${item.caseId ? ` with case ${item.caseId}` : ''}.`
                  : 'Execution failed. No case was written.',
              )
              .join(' ');
      setAction({ state: 'result', tone: 'ok', title: 'Recovery finished', text });
      reload();
    } catch {
      setAction({
        state: 'unknown',
        checking: false,
        text: 'The outcome is not known. Reload the claim to see what the server recorded. Nothing is sent again automatically.',
      });
    }
  }

  const waiting = load.state === 'ready' && WAITING.includes(load.item.stage) && !busy;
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
          Claim review
        </h1>
        <p role="status">Loading the claim…</p>
      </section>
    );
  }

  if (load.state === 'signed_out') {
    return (
      <section className="claims-page">
        <h1 ref={titleRef} tabIndex={-1}>
          Claim review
        </h1>
        <ClaimsSession onStarted={reload} />
      </section>
    );
  }

  if (load.state === 'error' || load.state === 'missing') {
    return (
      <section className="claims-page" aria-live="polite">
        <h1 ref={titleRef} tabIndex={-1}>
          {load.state === 'missing' ? 'Claim not found' : 'This page could not load the claim'}
        </h1>
        <p className="notice danger" role="alert">
          {load.state === 'missing' ? 'This claim is not in your inbox.' : load.message}
        </p>
        <div className="actions">
          <button type="button" className="secondary" onClick={reload}>
            Try again
          </button>
        </div>
        <p>
          <Link href="/desk">Go back to the claims desk</Link>
        </p>
      </section>
    );
  }

  const { item, evaluation, merchantOrigin } = load;
  const { handoff, stage } = item;
  const version = handoff.currentVersion;
  const decisions = evaluation.state === 'ready' ? decisionRows(evaluation.value) : [];
  const unavailable = decisions.filter((row) => !row.allowed);

  return (
    <section className="claims-page">
      <h1 ref={titleRef} tabIndex={-1}>
        Claim review: {item.current.claim.orderReference}
      </h1>
      <p className="claims-status">{STAGE_NOTE[stage]}</p>
      <p className="hint">
        {resolutionText(item.current.resolution)} · from {handoff.senderName} · version {version} ·
        updated {when(handoff.updatedAt)}
      </p>
      <ClaimPhoto src={`${merchantOrigin}/api/v1/claims/${encodeURIComponent(handoffId)}/photo`} />
      {stale && waiting && (
        <p className="hint" role="status">
          This page could not refresh. It will try again.
        </p>
      )}

      {stage === 'review' && (
        <div className="claims-step">
          <h2>Decide this claim</h2>
          {evaluation.state === 'error' && (
            <p className="notice danger" role="alert">
              This page could not load the evaluation, so you cannot send a decision. Reload the
              page.
            </p>
          )}
          {evaluation.state === 'ready' && (
            <>
              {evaluation.value.findings.map((finding) => (
                <p key={finding}>{FINDING_TEXT[finding]}</p>
              ))}
              <h3>The policy allows</h3>
              <ul className="claims-plain">
                {decisions
                  .filter((row) => row.allowed)
                  .map((row) => (
                    <li key={row.id}>{row.label}</li>
                  ))}
              </ul>
              {unavailable.length > 0 && (
                <p className="hint">
                  Not available: {unavailable.map((row) => row.label.toLowerCase()).join(', ')}.
                </p>
              )}
              <label htmlFor="staff-note">Staff note (optional)</label>
              <textarea
                id="staff-note"
                rows={2}
                maxLength={2000}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                aria-describedby="staff-note-hint"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const { findings, allowed, parameters, policyId } = evaluation.value;
                  void runAgent({
                    task: 'review_claim',
                    handoffId,
                    version,
                    status: handoff.status,
                    evaluation: { findings, allowed, parameters, policyId },
                    ...(note.trim() ? { staffNote: note.trim() } : {}),
                  });
                }}
              >
                {action.state === 'working' ? 'Working…' : 'Ask the claims assistant'}
              </button>
              <p className="hint" id="staff-note-hint">
                The assistant suggests one decision. You review it before anything is sent.
              </p>
            </>
          )}
        </div>
      )}

      {stage === 'execution_unresolved' && (
        <div className="claims-step">
          <h2>Check the interrupted send</h2>
          <p>This reads the courier records and writes down what happened.</p>
          <button type="button" disabled={busy} onClick={() => void recover()}>
            {action.state === 'working' ? 'Working…' : 'Check what happened'}
          </button>
        </div>
      )}

      {stage === 'ready_to_complete' && (
        <div className="claims-step">
          <h2>Finish the claim</h2>
          <p>The assistant suggests finishing the claim. You review it before anything is sent.</p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runAgent({ task: 'complete_claim', handoffId, version })}
          >
            {action.state === 'working' ? 'Working…' : 'Finish claim'}
          </button>
        </div>
      )}

      {(WAITING.includes(stage) || stage === 'closed') && (
        <div className="claims-step">
          <h2>{stage === 'closed' ? 'See the result' : 'Continue on the shop site'}</h2>
          <p>{NEXT_ON_SHOP[stage]}</p>
          <p>
            <a
              href={`${merchantOrigin}/${stage === 'waiting_for_merchant_approval' ? 'office' : 'claims'}/${encodeURIComponent(handoffId)}`}
              target="_blank"
              rel="noreferrer"
            >
              Open this claim on the shop site (new tab)
            </a>
          </p>
        </div>
      )}

      <div aria-live="polite" className="claims-live">
        {action.state === 'working' && <p role="status">{action.text}</p>}
        {action.state === 'result' && (
          <div className={`notice claims-result ${action.tone}`}>
            <h2 ref={resultRef} tabIndex={-1}>
              {action.title}
            </h2>
            <p>{action.text}</p>
          </div>
        )}
        {action.state === 'unknown' && (
          <div className="notice claims-result info">
            <h2 ref={resultRef} tabIndex={-1}>
              Checking
            </h2>
            <p>{action.text}</p>
            {action.operationId && !action.checking && (
              <button
                type="button"
                className="secondary"
                onClick={() => void checkOperation(action.operationId ?? '')}
              >
                Check again
              </button>
            )}
            {!action.operationId && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setAction({ state: 'idle' });
                  reload();
                }}
              >
                Reload the claim
              </button>
            )}
          </div>
        )}
      </div>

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
            <div>
              <dt>Received</dt>
              <dd>
                From {handoff.senderName} · {when(handoff.createdAt)}
              </dd>
            </div>
            {handoff.approvedVersion !== null && (
              <div>
                <dt>Approved version</dt>
                <dd>{handoff.approvedVersion}</dd>
              </div>
            )}
            {handoff.acceptedVersion !== null && (
              <div>
                <dt>Accepted version</dt>
                <dd>{handoff.acceptedVersion}</dd>
              </div>
            )}
            {evaluation.state === 'ready' && (
              <div>
                <dt>Policy</dt>
                <dd>
                  <code>{evaluation.value.policyId}</code>
                </dd>
              </div>
            )}
          </dl>
        </details>
      </div>
    </section>
  );
}

function decisionRows(evaluation: ClaimEvaluation) {
  return DECISION_ORDER.map((id) => {
    const entries = evaluation.allowed.filter((entry) => entry.decision === id);
    const offers = entries.flatMap((entry) =>
      entry.decision === 'counter' ? [resolutionText(entry.resolution)] : [],
    );
    const extra =
      offers.length > 0
        ? `: ${offers.join(' or ')}`
        : id === 'clarify' && entries.length > 0
          ? ': photo of the damage'
          : '';
    return { id, allowed: entries.length > 0, label: `${DECISION_TEXT[id]}${extra}` };
  });
}
