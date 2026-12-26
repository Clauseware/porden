'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  createPordenClient,
  getErrorMessage,
  PordenError,
  requireModelAnswer,
} from '@porden/sdk/delivery';
import type { ReceivedCase } from '@porden/contracts';
import { AgentText } from '../../agent-text';
import { agentFailureText } from '../../claims-agent';
import { withVisitorKey } from '../../key-dialog';
import { loadAgent } from './claims/agent';

type Session = { state: 'starting' } | { state: 'ready' } | { state: 'error'; message: string };
type Ask =
  | { state: 'idle' }
  | { state: 'working' }
  | { state: 'answer'; text: string; proposed: boolean }
  | { state: 'error'; text: string };
export default function CourierHome({ receiptId }: { receiptId?: string }) {
  const [session, setSession] = useState<Session>({ state: 'starting' });
  const [receipt, setReceipt] = useState<ReceivedCase | null>(null);
  const [ask, setAsk] = useState<Ask>({ state: 'idle' });

  async function askAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = new FormData(event.currentTarget).get('question');
    if (typeof question !== 'string' || !question.trim()) return;
    setAsk({ state: 'working' });
    try {
      const { agent, result } = await withVisitorKey(
        async () => {
          const loaded = await loadAgent();
          const answered = await loaded.engine.runTurn(question.trim());
          requireModelAnswer(answered.text);
          return { agent: loaded, result: answered };
        },
        (reason) => setAsk({ state: 'answer', text: reason, proposed: false }),
      );
      const proposed = (result.presentation?.components ?? []).some(
        (component) => agent.actionBindings(component).length > 0,
      );
      setAsk({ state: 'answer', text: result.text, proposed });
    } catch (error) {
      setAsk({ state: 'error', text: agentFailureText(error) });
    }
  }

  useEffect(() => {
    let active = true;
    const client = createPordenClient();
    client
      .getSession()
      .catch((cause) => {
        if (cause instanceof PordenError && cause.status === 401) return client.startSession();
        throw cause;
      })
      .then(async () => {
        if (!active) return;
        setSession({ state: 'ready' });
        if (receiptId) {
          const found = await client.getReceipt(receiptId);
          if (active) setReceipt(found);
        }
      })
      .catch((cause) => {
        if (active) setSession({ state: 'error', message: getErrorMessage(cause) });
      });
    return () => {
      active = false;
    };
  }, [receiptId]);

  return (
    <section className="claims-page">
      <h1>Ask a question</h1>
      <p>Ask about a parcel or a claim. Staff review claims on this site.</p>
      {session.state === 'starting' && <p role="status">Loading…</p>}
      {session.state === 'error' && (
        <p className="notice danger" role="alert">
          {session.message} Reload this page to try again.
        </p>
      )}
      {session.state === 'ready' && (
        <>
          <form className="ask-card" onSubmit={askAgent}>
            <label htmlFor="question">Ask the courier agent</label>
            <textarea
              id="question"
              name="question"
              data-agent-check="input"
              required
              maxLength={1000}
              rows={4}
            />
            <button data-agent-check="send" disabled={ask.state === 'working'}>
              {ask.state === 'working' ? 'Sending…' : 'Send'}
            </button>
            <div role="status">
              {ask.state === 'answer' && (
                <>
                  {ask.text && <AgentText text={ask.text} />}
                  {ask.proposed && (
                    <p className="hint">
                      The agent suggested an action. Staff decide claims on the claims desk.
                    </p>
                  )}
                </>
              )}
            </div>
            {ask.state === 'error' && (
              <p className="notice danger" role="alert">
                {ask.text}
              </p>
            )}
          </form>
          <p className="home-actions">
            <Link href="/desk">Claims desk</Link>
            {' · '}
            <Link href="/policy">Claims policy</Link>
          </p>
        </>
      )}
      {receipt && (
        <section className="claims-section" aria-labelledby="receipt-title">
          <h2 id="receipt-title">Case recorded</h2>
          <p>This confirms the courier accepted the case.</p>
          <dl>
            <div>
              <dt>Case</dt>
              <dd>
                <code>{receipt.caseId}</code>
              </dd>
            </div>
            <div>
              <dt>Receipt</dt>
              <dd>
                <code>{receipt.receiptId}</code>
              </dd>
            </div>
            <div>
              <dt>Received</dt>
              <dd>{new Date(receipt.receivedAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt>Order</dt>
              <dd>{receipt.data.orderReference}</dd>
            </div>
            <div>
              <dt>What was damaged</dt>
              <dd>{receipt.data.damageDescription}</dd>
            </div>
            {receipt.data.deliveryAddress && (
              <div>
                <dt>Delivery address</dt>
                <dd>{receipt.data.deliveryAddress}</dd>
              </div>
            )}
          </dl>
        </section>
      )}
    </section>
  );
}
