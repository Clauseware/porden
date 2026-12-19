'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { createPordenClient, getErrorMessage, PordenError } from '@porden/sdk/delivery';
import type { ReceivedCase } from '@porden/contracts';
import { Workspace, Zone } from '../../workspace';
import { loadAgent } from './claims/agent';
type Session = { state: 'starting' } | { state: 'ready' } | { state: 'error'; message: string };
type Ask =
  | { state: 'idle' }
  | { state: 'working' }
  | { state: 'answer'; text: string; proposed: boolean }
  | { state: 'error' };
// The demo has no password: this page starts a courier session itself.
export default function CourierHome({ receiptId }: { receiptId?: string }) {
  const [session, setSession] = useState<Session>({ state: 'starting' });
  const [receipt, setReceipt] = useState<ReceivedCase | null>(null);
  const [ask, setAsk] = useState<Ask>({ state: 'idle' });
  // Runs the courier network on the visitor's message. The agent can only propose an action:
  // this page never submits it, so no case changes here.
  async function askAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = new FormData(event.currentTarget).get('question');
    if (typeof question !== 'string' || !question.trim()) return;
    setAsk({ state: 'working' });
    try {
      const agent = await loadAgent();
      const result = await agent.engine.runTurn(question.trim());
      const proposed = (result.presentation?.components ?? []).some(
        (component) => agent.actionBindings(component).length > 0,
      );
      setAsk({ state: 'answer', text: result.text, proposed });
    } catch {
      setAsk({ state: 'error' });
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
    <Workspace>
      <Zone step="01" title="Courier account">
        {session.state === 'starting' && <p role="status">Starting your demo session…</p>}
        {session.state === 'error' && (
          <p className="notice danger" role="alert">
            {session.message} Reload this page to try again.
          </p>
        )}
        {session.state === 'ready' && (
          <>
            <p className="notice">
              Return to the merchant site. When it asks you, open the courier approval window and
              review the exact case details.
            </p>
            <form onSubmit={askAgent}>
              <label htmlFor="question">Ask the courier agent</label>
              <textarea
                id="question"
                name="question"
                required
                maxLength={1000}
                rows={3}
                aria-describedby="question-hint"
              />
              <p className="hint" id="question-hint">
                The agent can only propose an action. It does not change a case.
              </p>
              <button disabled={ask.state === 'working'}>
                {ask.state === 'working' ? 'Sending…' : 'Send'}
              </button>
            </form>
            <div role="status">
              {ask.state === 'answer' && (
                <>
                  {ask.text && <p>{ask.text}</p>}
                  {ask.proposed && (
                    <p className="hint">
                      The agent proposed an action. This page does not send it. Staff review claim
                      decisions in the <Link href="/claims">claims inbox</Link>.
                    </p>
                  )}
                </>
              )}
            </div>
            {ask.state === 'error' && (
              <p className="notice danger" role="alert">
                This page could not reach the agent. Try again.
              </p>
            )}
          </>
        )}
      </Zone>
      <Zone
        side
        step="02"
        title={receipt ? 'Courier-owned case record' : 'Your approval stays here'}
      >
        {receipt ? (
          <>
            <p>
              <strong>Case accepted</strong>
            </p>
            <p>The courier stores this record. It confirms acceptance, not resolution.</p>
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
                <dt>Damage description</dt>
                <dd>{receipt.data.damageDescription}</dd>
              </div>
              {receipt.data.deliveryAddress && (
                <div>
                  <dt>Delivery address</dt>
                  <dd>{receipt.data.deliveryAddress}</dd>
                </div>
              )}
            </dl>
          </>
        ) : (
          <>
            <p>
              Opening this page does not create a case. You will review and approve the requested
              write in a separate courier window.
            </p>
            <p>
              You can refuse the request there. Check an uncertain result before you submit again.
            </p>
          </>
        )}
      </Zone>
    </Workspace>
  );
}
