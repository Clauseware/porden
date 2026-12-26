'use client';

import { ClaimView, type ClaimPolicy, type OrderFacts } from '@porden/contracts/delivery-claims';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { photoUploadBody } from '../../../../claim-photo-file';
import {
  agentFailureText,
  proposeClaimAction,
  submitClaimProposal,
  type ClaimTask,
  type ClaimTurn,
} from '../../../../claims-agent';
import { createMerchantClaimsClient } from '../../../../claims-client';
import ClaimsSession from '../../../../claims-session';
import { withVisitorKey } from '../../../../key-dialog';
import ModelAccess from '../../../../model-access';
import { loadAgent, type Agent } from '../agent';
import { deriveClaim } from './claim-args';
import { type ClaimField, failureText, isSignedOut, moneyText, refusalText } from '../copy';
import { SharedFields } from '../shared-fields';

type Facts =
  | { state: 'loading' }
  | { state: 'signed_out' }
  | { state: 'error'; message: string }
  | { state: 'ready'; order: OrderFacts; policy: ClaimPolicy };

type Message = { role: 'customer' | 'assistant'; text: string };
type Proposal = {
  turn: Extract<ClaimTurn, { kind: 'proposal' }>;
  agent: Agent;
  approvedFields: readonly ClaimField[];
};
type Phase =
  | { state: 'idle' }
  | { state: 'working'; text: string }
  | { state: 'proposed'; proposal: Proposal }
  | {
      state: 'result';
      tone: 'ok' | 'info' | 'refused' | 'error';
      title: string;
      text: string;
      claimId?: string;
    }
  | { state: 'unknown'; operationId?: string; checking: boolean; text: string };

const SAMPLES = [
  {
    id: 'replacement',
    label: 'Replacement',
    text: 'The vase arrived shattered and the box was crushed. Please send a replacement. I have a photo of the damage.',
  },
  {
    id: 'clarify',
    label: '$40 refund without a photo',
    text: 'The vase arrived cracked. Please refund 40.00 USD. I do not have a photo.',
  },
  {
    id: 'counter',
    label: 'Full refund',
    text: 'The vase arrived shattered. I have a photo of the damage. I want a full refund. Do not share my delivery address.',
  },
] as const;

export default function FileClaim() {
  const [client] = useState(() => createMerchantClaimsClient());
  const [facts, setFacts] = useState<Facts>({ state: 'loading' });
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [photoFile, setPhotoFile] = useState<File | undefined>();
  const [phase, setPhase] = useState<Phase>({ state: 'idle' });
  const [tick, setTick] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const proposedRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // The page loads the facts first. The assistant never fetches them (contract section 6).
  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const order = await client.order('DEMO-1042');
        const policy = await client.courierPolicy(await client.peerOrigin());
        if (active) setFacts({ state: 'ready', order, policy });
      } catch (error) {
        if (active)
          setFacts(
            isSignedOut(error)
              ? { state: 'signed_out' }
              : { state: 'error', message: failureText(error, 'We could not find your order.') },
          );
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [client, tick]);

  useEffect(() => {
    if (facts.state !== 'loading') titleRef.current?.focus();
  }, [facts.state]);
  useEffect(() => {
    if (phase.state === 'result' || phase.state === 'unknown') resultRef.current?.focus();
    if (phase.state === 'proposed') proposedRef.current?.focus();
  }, [phase]);

  const working = phase.state === 'working' || phase.state === 'unknown';
  const canSend = facts.state === 'ready' && text.trim().length > 0 && !working;

  useEffect(() => {
    if (phase.state !== 'working') return;
    const started = Date.now();
    const timer = window.setInterval(
      () => setElapsed(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [phase.state]);

  async function send() {
    if (facts.state !== 'ready' || !canSend) return;
    const message = text.trim();
    setElapsed(0);
    setPhase({
      state: 'working',
      text: 'The shop assistant on this site is drafting a claim from your message.',
    });
    try {
      const task: ClaimTask = {
        task: 'file_claim',
        customerMessage: [
          ...messages.filter((entry) => entry.role === 'customer').map((entry) => entry.text),
          message,
        ].join('\n'),
        order: facts.order,
        courierPolicy: facts.policy,
      };
      const { agent, turn } = await withVisitorKey(async () => {
        const loaded = await loadAgent();
        return {
          agent: loaded,
          turn: await proposeClaimAction(loaded.engine, loaded.actionBindings, task),
        };
      });
      if (turn.kind === 'none') {
        setMessages((previous) => [
          ...previous,
          { role: 'customer', text: message },
          { role: 'assistant', text: turn.text },
        ]);
        setText('');
        if (turn.reason === 'INVALID_OUTPUT') {
          setPhase({
            state: 'result',
            tone: 'error',
            title: 'No valid claim',
            text: turn.text,
          });
        } else {
          setPhase({ state: 'idle' });
          inputRef.current?.focus();
        }
        return;
      }
      if (turn.kind === 'invalid') {
        setPhase({
          state: 'result',
          tone: 'error',
          title: 'No valid claim',
          text: 'The assistant could not prepare a valid action. Nothing was sent. Try again.',
        });
        return;
      }
      // The action's arguments are flat. The fields to share are derived the way the action does it.
      const derived = deriveClaim(turn.arguments);
      if (!derived) {
        setPhase({
          state: 'result',
          tone: 'error',
          title: 'No valid claim',
          text: 'The assistant prepared a claim with details that are not valid. Nothing was sent. Try again.',
        });
        return;
      }
      const filed = {
        ...turn,
        arguments: {
          ...turn.arguments,
          photoProvided: Boolean(photoFile),
        },
      };
      setMessages((previous) => [...previous, { role: 'customer', text: message }]);
      setPhase({
        state: 'proposed',
        proposal: { turn: filed, agent, approvedFields: derived.approvedFields },
      });
    } catch (error) {
      setPhase({
        state: 'result',
        tone: 'error',
        title: 'Not sent',
        text: `${agentFailureText(error)} Nothing was sent. Your message is still in the box.`,
      });
    }
  }

  async function attachPhoto(handoffId: string) {
    if (!photoFile) return true;
    try {
      await client.uploadPhoto(await photoUploadBody(photoFile, handoffId));
      return true;
    } catch {
      return false;
    }
  }

  async function checkOperation(operationId: string) {
    setPhase({
      state: 'unknown',
      operationId,
      checking: true,
      text: 'Checking what the server recorded. Nothing is sent again.',
    });
    try {
      const mutation = await client.operation(operationId);
      const photoSaved = await attachPhoto(mutation.handoff.id);
      setText('');
      setPhase({
        state: 'result',
        tone: photoSaved ? 'ok' : 'error',
        title: 'Claim sent',
        text: photoSaved
          ? 'The server recorded your claim.'
          : 'The server recorded your claim. The photo could not be saved. Use a JPEG, PNG or WebP under 1 MB.',
        claimId: mutation.handoff.id,
      });
    } catch {
      setPhase({
        state: 'unknown',
        operationId,
        checking: false,
        text: 'The server did not confirm the outcome yet. Check again. Nothing is sent again automatically.',
      });
    }
  }

  async function review(proposal: Proposal) {
    setPhase({ state: 'working', text: 'Waiting for your review in the dialog…' });
    try {
      const outcome = await submitClaimProposal(proposal.agent.engine, proposal.turn);
      if (outcome.status === 'succeeded') {
        const view = ClaimView.safeParse(outcome.result);
        const photoSaved = view.success ? await attachPhoto(view.data.handoff.id) : !photoFile;
        setText('');
        setPhase({
          state: 'result',
          tone: photoSaved ? 'ok' : 'error',
          title: 'Claim sent',
          text: !view.success
            ? 'The server accepted your claim. This page could not read its status.'
            : photoSaved
              ? 'The server recorded your claim.'
              : 'The server recorded your claim. The photo could not be saved. Use a JPEG, PNG or WebP under 1 MB.',
          ...(view.success ? { claimId: view.data.handoff.id } : {}),
        });
      } else if (outcome.status === 'refused') {
        setPhase({
          state: 'result',
          tone: 'refused',
          title: 'Refused',
          text: refusalText(outcome.code),
        });
      } else if (outcome.status === 'cancelled') {
        setPhase({
          state: 'result',
          tone: 'info',
          title: 'Cancelled',
          text: 'You cancelled in the review dialog. Nothing changed. Your message is still in the box.',
        });
      } else if (outcome.operationId) {
        await checkOperation(outcome.operationId);
      } else {
        setPhase({
          state: 'unknown',
          checking: false,
          text: 'The outcome is not known. Nothing is sent again automatically. If you are unsure, ask the shop before you file this claim again.',
        });
      }
    } catch {
      setPhase({
        state: 'unknown',
        checking: false,
        text: 'The outcome is not known. Nothing is sent again automatically. If you are unsure, ask the shop before you file this claim again.',
      });
    }
  }

  if (facts.state === 'loading') {
    return (
      <section className="claims-page" aria-live="polite" aria-busy="true">
        <h1 ref={titleRef} tabIndex={-1}>
          Report a problem
        </h1>
        <p role="status">Loading your order and the courier’s policy…</p>
      </section>
    );
  }

  if (facts.state === 'signed_out') {
    return (
      <section className="claims-page">
        <h1 ref={titleRef} tabIndex={-1}>
          Report a problem
        </h1>
        <ClaimsSession
          onStarted={() => {
            setFacts({ state: 'loading' });
            setTick(tick + 1);
          }}
        />
      </section>
    );
  }

  if (facts.state === 'error') {
    return (
      <section className="claims-page" aria-live="polite">
        <h1 ref={titleRef} tabIndex={-1}>
          Report a problem
        </h1>
        <p className="notice danger" role="alert">
          {facts.message}
        </p>
        <button
          type="button"
          className="secondary"
          onClick={() => {
            setFacts({ state: 'loading' });
            setTick(tick + 1);
          }}
        >
          Try again
        </button>
      </section>
    );
  }

  const { order } = facts;
  // The form steps aside while a draft is under review and once the claim is sent.
  const drafting = phase.state !== 'proposed' && !(phase.state === 'result' && phase.claimId);

  return (
    <section className="claims-page">
      <h1 ref={titleRef} tabIndex={-1}>
        Report a problem
      </h1>
      <p className="hint">
        Order {order.orderReference} · {order.description} · {order.parcelClass} parcel · item value{' '}
        {moneyText(order.declaredValueMinor, order.currency)}
      </p>

      {messages.some((message) => message.role === 'assistant') && (
        <ol className="claims-turns" aria-label="Conversation">
          {messages.map((message, index) => (
            <li key={index}>
              <strong>{message.role === 'customer' ? 'You' : 'Assistant'}:</strong> {message.text}
            </li>
          ))}
        </ol>
      )}

      {drafting && (
        <form
          className="claims-step"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <label htmlFor="damage">Describe the damage</label>
          <textarea
            id="damage"
            ref={inputRef}
            rows={4}
            maxLength={2000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            aria-describedby="damage-hint"
          />
          <p className="hint">Or start from a sample</p>
          <div className="sample-row">
            {SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="secondary"
                disabled={working}
                onClick={() => {
                  setText(sample.text);
                  inputRef.current?.focus();
                }}
              >
                {sample.label}
              </button>
            ))}
          </div>
          <label htmlFor="photo">Photo of the damage</label>
          <input
            id="photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={working}
            onChange={(event) => setPhotoFile(event.target.files?.[0])}
          />
          <p className="hint">
            JPEG, PNG or WebP, up to 1 MB. A refund over 25.00 USD needs a photo.
          </p>
          <p className="hint" id="damage-hint">
            The shop assistant drafts the claim. You review it before anything is sent.
          </p>
          <div className="actions">
            <button type="submit" disabled={!canSend}>
              {phase.state === 'working' ? 'Working…' : 'Send'}
            </button>
          </div>
        </form>
      )}

      <div aria-live="polite" className="claims-live">
        {phase.state === 'working' && (
          <p role="status">
            {phase.text} {elapsed}s so far. The free model can take up to a minute. Keep this tab
            open.
          </p>
        )}

        {phase.state === 'proposed' && (
          <div className="claims-step">
            <h2 ref={proposedRef} tabIndex={-1}>
              Review before sending
            </h2>
            <p>{phase.proposal.turn.text || 'The assistant drafted a claim.'}</p>
            <SharedFields
              heading="Fields that will be shared with the courier"
              approved={phase.proposal.approvedFields}
            />
            <div className="actions">
              <button type="button" onClick={() => void review(phase.proposal)}>
                Review and send
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setPhase({ state: 'idle' });
                }}
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {phase.state === 'result' && (
          <div className={`notice claims-result ${phase.tone}`}>
            <h2 ref={resultRef} tabIndex={-1}>
              {phase.title}
            </h2>
            <p>{phase.text}</p>
            {phase.claimId && (
              <p>
                <Link
                  href={`/claims/${encodeURIComponent(phase.claimId)}`}
                  data-handoff-id={phase.claimId}
                >
                  Open this order
                </Link>
              </p>
            )}
          </div>
        )}

        {phase.state === 'unknown' && (
          <div className="notice claims-result info">
            <h2 ref={resultRef} tabIndex={-1}>
              Checking
            </h2>
            <p>{phase.text}</p>
            {phase.operationId && !phase.checking && (
              <button
                type="button"
                className="secondary"
                onClick={() => void checkOperation(phase.operationId ?? '')}
              >
                Check again
              </button>
            )}
            {!phase.operationId && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setPhase({ state: 'idle' });
                }}
              >
                Start over
              </button>
            )}
          </div>
        )}
      </div>

      <div className="claims-more">
        <ModelAccess />
      </div>
    </section>
  );
}
