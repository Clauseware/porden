'use client';

import type { PordenEvent, TransferOutcome, VerifiedReceipt } from '@porden/contracts';
import type { ClaimConsent } from '@porden/contracts/delivery-claims';
import { AgentRefusal, createPordenClient, getErrorMessage } from '@porden/sdk/delivery';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createMerchantClaimsClient } from '../../../../claims-client';
import { withVisitorKey } from '../../../../key-dialog';
import { readVisitorModel } from '../../../../visitor-model';
import { ALL_FIELDS, failureText, FIELD_LABEL, type ClaimField } from '../copy';

// The merchant server keeps what the customer consented to share until the case can't be sent.
type Consent =
  | { state: 'loading' }
  | { state: 'ready'; consent: ClaimConsent | null }
  | { state: 'error'; message: string };

type State =
  | { state: 'idle' }
  | { state: 'sending'; step: number }
  | { state: 'working'; text: string }
  | { state: 'result'; tone: 'ok' | 'info' | 'refused' | 'error'; title: string; text: string }
  | { state: 'unknown'; transferId: string; text: string };

export type SentCase = { receipt: VerifiedReceipt; approvedFields: readonly ClaimField[] };

// What the SDK transfer() does after the consent click, in the order it happens. The second step
// is the model call (about a minute with the free model). The third needs the person: the
// "Open action site" box that opens the courier window from a real click, then approval in that
// window.
const STEPS = [
  'Recording what you agreed to share',
  'Asking the courier to file the case',
  'Approve the case in the courier window',
  'Checking the courier’s receipt',
];
const STEP_HINT = [
  'Recording your consent…',
  'This can take a few minutes with the current model. Keep this tab open.',
  'Waiting for you. Open the courier window when this page asks, and approve the case there. If your browser blocks the window, allow pop-ups for this site.',
  'Verifying the receipt…',
];
// The SDK transfer() has no timeout of its own, so each wait gets a limit here.
const PREPARE_LIMIT_MS = 120_000;
const CONFIRM_LIMIT_MS = 150_000;

const draftKey = (handoffId: string, version: number) =>
  `porden-claim-transfer:${handoffId}:${version}`;

// Sends the case for the ACCEPTED version through the existing transfer flow (contract section 7):
// a draft with governance {handoffId, version}, then the SDK transfer(). Consent is for that version.
export function SendCase(props: {
  handoffId: string;
  version: number;
  courierOrigin: string;
  executionReserved: boolean;
  cancel?: ReactNode;
  onSent: (sent: SentCase) => void;
  onChanged: () => void;
}) {
  const { handoffId, version } = props;
  const [saved, setSaved] = useState<Consent>({ state: 'loading' });
  const consent = saved.state === 'ready' ? saved.consent : null;
  const [state, setState] = useState<State>({ state: 'idle' });
  const resultRef = useRef<HTMLHeadingElement>(null);
  const run = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const draftId = useRef<string | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    let active = true;
    createMerchantClaimsClient()
      .consent(handoffId)
      .then((result) => {
        if (active) setSaved({ state: 'ready', consent: result.consent });
      })
      .catch((error: unknown) => {
        if (active)
          setSaved({
            state: 'error',
            message: failureText(error, 'This shop account did not file this claim.'),
          });
      });
    return () => {
      active = false;
    };
  }, [handoffId]);

  useEffect(() => {
    if (state.state === 'result' || state.state === 'unknown') resultRef.current?.focus();
  }, [state]);

  const busy = state.state === 'sending' || state.state === 'working' || state.state === 'unknown';
  const shared = consent
    ? ALL_FIELDS.filter((field) => consent.approvedFields.includes(field))
    : [];
  const withheld = ALL_FIELDS.filter((field) => !shared.includes(field));

  function accepted(outcome: TransferOutcome, approvedFields: readonly ClaimField[]) {
    if (outcome.status === 'accepted') {
      props.onSent({ receipt: outcome.receipt, approvedFields });
      setState({
        state: 'result',
        tone: 'ok',
        title: 'Case sent',
        text: 'The courier accepted the case. The receipt confirms acceptance, not resolution.',
      });
      props.onChanged();
    } else if (outcome.status === 'rejected') {
      setState({
        state: 'result',
        tone: 'refused',
        title: 'Refused',
        text: 'The courier refused the case. Nothing changed on your claim.',
      });
    } else if (outcome.status === 'cancelled') {
      setState({
        state: 'result',
        tone: 'info',
        title: 'Cancelled',
        text: 'The case was not sent. Nothing changed.',
      });
    } else {
      setState({
        state: 'unknown',
        transferId: outcome.transferId,
        text:
          outcome.reasonCode === 'RECEIVER_DECLINED'
            ? 'The request was declined in the courier window, so the courier did not start the case. Check the courier receipt to confirm before you send it again.'
            : 'The outcome is not known. Check the courier receipt before you send this case again. Nothing is sent again automatically.',
      });
    }
  }

  function stopWatching() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }

  // A run that ran out of time is abandoned: its late callbacks are ignored, and nothing it does
  // later can change what this screen says.
  function watch(token: number, ms: number, expire: () => void) {
    stopWatching();
    timer.current = window.setTimeout(() => {
      if (run.current === token) expire();
    }, ms);
  }

  function preparingTimedOut(token: number) {
    run.current = token + 1;
    const id = draftId.current;
    // Mark the draft cancelled so a late step of the abandoned run cannot submit it.
    if (id)
      void createPordenClient()
        .cancel(id)
        .catch(() => undefined);
    setState({
      state: 'result',
      tone: 'error',
      title: 'Not sent',
      text: 'The assistant did not prepare the transfer in time, so this page stopped the transfer. Nothing was sent to the courier. Try again, or enter your own key in “Use your own model”.',
    });
  }

  function confirmingTimedOut(token: number) {
    run.current = token + 1;
    const id = draftId.current;
    if (!id) return;
    setState({
      state: 'unknown',
      transferId: id,
      text: 'The courier window did not open, or you did not finish the approval. Allow pop-ups for this site. It is not known whether the courier recorded the case. Use “Check courier receipt” before you try again. Nothing is sent again automatically.',
    });
  }

  // The click on "Share and send" is the consent: it covers exactly the values shown above it.
  async function send() {
    if (!consent) return;
    const token = run.current + 1;
    run.current = token;
    draftId.current = undefined;
    const live = () => run.current === token;
    setState({ state: 'sending', step: 0 });
    const onEvent = (event: PordenEvent) => {
      if (!live()) return;
      if (event.type === 'consent_approved' || event.type === 'delegating') {
        setState({ state: 'sending', step: 1 });
        watch(token, PREPARE_LIMIT_MS, () => preparingTimedOut(token));
      } else if (event.type === 'submitted') {
        setState({ state: 'sending', step: 2 });
        watch(token, CONFIRM_LIMIT_MS, () => confirmingTimedOut(token));
      } else {
        stopWatching();
        if (event.type === 'receipt_verified') setState({ state: 'sending', step: 3 });
      }
    };
    try {
      let matches = true;
      // A transfer that throws was not submitted, so it is safe to run again with the visitor's key.
      const outcome = await withVisitorKey(async () => {
        try {
          const config = await createPordenClient().getConfig();
          const visitorModel = (await readVisitorModel()) ?? undefined;
          const client = createPordenClient({
            model: config.openrouterModel,
            visitorModel,
            onEvent,
          });
          const draft = await client.createDraft({
            recipientOrigin: config.recipientOrigin,
            caseType: 'delivery_damage',
            data: consent.data,
            governance: { handoffId, version },
          });
          draftId.current = draft.id;
          try {
            sessionStorage.setItem(draftKey(handoffId, version), draft.id);
          } catch {
            // Storage is blocked: the outcome can still be read from the claim itself.
          }
          // The transfer goes ahead only if it carries exactly what this page showed, to the courier
          // this page named. Anything else is declined before consent is recorded.
          matches = true;
          return await client.transfer({
            transferId: draft.id,
            approvedFields: consent.approvedFields,
            confirm: (requested) => {
              matches =
                requested.recipientOrigin === props.courierOrigin &&
                ALL_FIELDS.every(
                  (field) =>
                    requested.data[field] ===
                    (shared.includes(field) ? consent.data[field] : undefined),
                );
              return Promise.resolve(live() && matches);
            },
          });
        } catch (error) {
          // This page already stopped an abandoned run, so it must not ask for a key.
          if (!live()) throw new Error('RUN_ABANDONED', { cause: error });
          stopWatching();
          throw error;
        }
      });
      if (!live()) return;
      stopWatching();
      if (matches) accepted(outcome, consent.approvedFields);
      else
        setState({
          state: 'result',
          tone: 'error',
          title: 'Not sent',
          text: 'The details to send did not match what this page showed, so nothing was sent. Reload the claim and try again.',
        });
    } catch (error) {
      if (!live()) return;
      stopWatching();
      setState({
        state: 'result',
        tone: 'error',
        title: 'Not sent',
        text:
          error instanceof AgentRefusal && error.agentMessage
            ? `The assistant did not send the case. It said: “${error.agentMessage}” Your claim is unchanged.`
            : `${getErrorMessage(error)} Your claim is unchanged.`,
      });
    }
  }

  async function checkReceipt(transferId: string) {
    setState({ state: 'working', text: 'Checking the courier receipt…' });
    try {
      const draft = await createPordenClient().reconcile(transferId);
      if (draft.status === 'accepted' && draft.receipt) {
        accepted({ status: 'accepted', transferId, receipt: draft.receipt }, draft.approvedFields);
      } else {
        setState({
          state: 'unknown',
          transferId,
          text: 'The courier receipt is not confirmed yet. Check again later. Nothing was sent again.',
        });
      }
    } catch (error) {
      setState({
        state: 'unknown',
        transferId,
        text: `${getErrorMessage(error)} Nothing was sent again.`,
      });
    }
  }

  function storedDraft() {
    try {
      return sessionStorage.getItem(draftKey(handoffId, version)) ?? undefined;
    } catch {
      return undefined;
    }
  }

  return (
    <div className="claims-step">
      <h2>Send case to courier</h2>
      <p>
        The courier accepted version {version}. Share the details below, then approve the case on
        the courier site.
      </p>
      {saved.state === 'loading' && <p role="status">Loading the details you agreed to share…</p>}
      {saved.state === 'error' && (
        <p className="notice" role="alert">
          {saved.message}
        </p>
      )}
      {saved.state === 'ready' && !consent && !props.executionReserved && (
        <p className="notice">
          This site no longer keeps the details you agreed to share for this claim. You cannot send
          the case. File a new claim if you still need one.
        </p>
      )}
      {consent && (
        <>
          <h3>Fields that will be shared</h3>
          <dl>
            {shared.map((field) => (
              <div key={field}>
                <dt>{FIELD_LABEL[field]}</dt>
                <dd>{consent.data[field]}</dd>
              </div>
            ))}
          </dl>
          {withheld.length > 0 && (
            <p className="hint">
              Not shared: {withheld.map((field) => FIELD_LABEL[field].toLowerCase()).join(', ')}.
            </p>
          )}
        </>
      )}

      {state.state === 'sending' && (
        <ol className="claims-rows claims-progress" aria-label="Sending the case">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className={index > state.step ? 'later' : undefined}
              aria-current={index === state.step ? 'step' : undefined}
            >
              <span>{label}</span>
              <span className="end">
                {index < state.step ? 'Done' : index === state.step ? 'Now' : ''}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div aria-live="polite" className="claims-live">
        {state.state === 'sending' && <p role="status">{STEP_HINT[state.step]}</p>}
        {state.state === 'working' && <p role="status">{state.text}</p>}
        {state.state === 'result' && (
          <div className={`notice claims-result ${state.tone}`}>
            <h2 ref={resultRef} tabIndex={-1}>
              {state.title}
            </h2>
            <p>{state.text}</p>
          </div>
        )}
        {state.state === 'unknown' && (
          <div className="notice claims-result info">
            <h2 ref={resultRef} tabIndex={-1}>
              Checking
            </h2>
            <p>{state.text}</p>
            <button
              type="button"
              className="secondary"
              onClick={() => void checkReceipt(state.transferId)}
            >
              Check courier receipt
            </button>
          </div>
        )}
      </div>

      {props.executionReserved && state.state === 'idle' && storedDraft() && (
        <button
          type="button"
          className="secondary"
          onClick={() => {
            const id = storedDraft();
            if (id) void checkReceipt(id);
          }}
        >
          Check courier receipt
        </button>
      )}
      {((!props.executionReserved && state.state !== 'sending') || props.cancel) && (
        <div className="actions">
          {!props.executionReserved && state.state !== 'sending' && (
            <button type="button" disabled={busy || !consent} onClick={() => void send()}>
              {state.state === 'working' ? 'Working…' : 'Share and send'}
            </button>
          )}
          {props.cancel}
        </div>
      )}
    </div>
  );
}
