'use client';

import type { OrderFacts } from '@porden/contracts/delivery-claims';
import { requireModelAnswer } from '@porden/sdk/delivery';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { AgentText } from '../../agent-text';
import { agentFailureText } from '../../claims-agent';
import { createMerchantClaimsClient } from '../../claims-client';
import ClaimsSession from '../../claims-session';
import { withVisitorKey } from '../../key-dialog';
import { loadAgent } from './claims/agent';
import { failureText, isSignedOut, moneyText } from './claims/copy';

type Load =
  | { state: 'loading' }
  | { state: 'signed_out' }
  | { state: 'error'; message: string }
  | { state: 'ready'; order: OrderFacts };

type Ask =
  | { state: 'idle' }
  | { state: 'working' }
  | { state: 'answer'; text: string }
  | { state: 'error'; text: string };

export default function Storefront() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [tick, setTick] = useState(0);
  const [ask, setAsk] = useState<Ask>({ state: 'idle' });

  async function askShop(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = new FormData(event.currentTarget).get('question');
    if (typeof question !== 'string' || !question.trim()) return;
    setAsk({ state: 'working' });
    try {
      const text = await withVisitorKey(
        async () => {
          const agent = await loadAgent();
          const result = await agent.engine.runTurn(question.trim());
          requireModelAnswer(result.text);
          return result.text;
        },
        (reason) => setAsk({ state: 'answer', text: reason }),
      );
      setAsk({ state: 'answer', text });
    } catch (error) {
      setAsk({ state: 'error', text: agentFailureText(error) });
    }
  }

  useEffect(() => {
    let active = true;
    createMerchantClaimsClient()
      .order('DEMO-1042')
      .then((order) => {
        if (active) setLoad({ state: 'ready', order });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoad(
          isSignedOut(error)
            ? { state: 'signed_out' }
            : { state: 'error', message: failureText(error, 'We could not find your order.') },
        );
      });
    return () => {
      active = false;
    };
  }, [tick]);

  return (
    <section className="storefront">
      <h1>Your order</h1>
      <p>If this parcel arrived damaged, report it here.</p>
      {load.state === 'loading' && <p role="status">Loading your order…</p>}
      {load.state === 'signed_out' && (
        <ClaimsSession
          onStarted={() => {
            setLoad({ state: 'loading' });
            setTick((value) => value + 1);
          }}
        />
      )}
      {load.state === 'error' && (
        <>
          <p className="notice danger" role="alert">
            {load.message}
          </p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setLoad({ state: 'loading' });
              setTick((value) => value + 1);
            }}
          >
            Try again
          </button>
        </>
      )}
      {load.state === 'ready' && (
        <>
          <div className="shop-split">
            <div className="order-card">
              <p className="order-item">{load.order.description}</p>
              <p className="hint">Order {load.order.orderReference}</p>
              <dl>
                <div>
                  <dt>Parcel</dt>
                  <dd>{load.order.parcelClass}</dd>
                </div>
                <div>
                  <dt>Item value</dt>
                  <dd>{moneyText(load.order.declaredValueMinor, load.order.currency)}</dd>
                </div>
              </dl>
            </div>
            <aside className="next-step">
              <h2>Parcel damaged?</h2>
              <p>Describe what happened. You check the claim before it is sent.</p>
              <Link className="button" href="/claims/new">
                Report a problem
              </Link>
            </aside>
          </div>
          <form className="ask-card" onSubmit={(event) => void askShop(event)}>
            <label htmlFor="ask-shop">Ask the shop</label>
            <textarea
              id="ask-shop"
              name="question"
              data-agent-check="input"
              required
              maxLength={1000}
              rows={3}
            />
            <button data-agent-check="send" disabled={ask.state === 'working'}>
              {ask.state === 'working' ? 'Sending…' : 'Send'}
            </button>
            <div role="status">
              {ask.state === 'answer' && <AgentText text={ask.text} />}
              {ask.state === 'error' && (
                <p className="notice danger" role="alert">
                  {ask.text}
                </p>
              )}
            </div>
          </form>
          <p className="staff-entry">
            <Link href="/claims">Your claims</Link>
          </p>
        </>
      )}
    </section>
  );
}
