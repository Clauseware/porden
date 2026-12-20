'use client';

import type { OrderFacts } from '@porden/contracts/delivery-claims';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createMerchantClaimsClient } from '../../claims-client';
import ClaimsSession from '../../claims-session';
import { failureText, isSignedOut, moneyText } from './claims/copy';

type Load =
  | { state: 'loading' }
  | { state: 'signed_out' }
  | { state: 'error'; message: string }
  | { state: 'ready'; order: OrderFacts };

export default function Storefront() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [tick, setTick] = useState(0);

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
          <p className="staff-entry">
            <Link href="/claims">Your claims</Link>
            {' · '}
            <Link href="/staff">Shop staff</Link>
          </p>
        </>
      )}
    </section>
  );
}
