'use client';

import type { MerchantClaimList } from '@porden/contracts/delivery-claims';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createMerchantClaimsClient } from '../../../claims-client';
import ClaimsSignIn from '../../../claims-sign-in';
import { failureText, isSignedOut, when } from './copy';

type View =
  | { state: 'loading' }
  | { state: 'signed_out' }
  | { state: 'error'; message: string }
  | { state: 'ready'; list: MerchantClaimList };

// The signed-in customer's claims, newest first. Each claim's status is read on its own page.
export default function ClaimList() {
  const [view, setView] = useState<View>({ state: 'loading' });
  const [tick, setTick] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    createMerchantClaimsClient()
      .claims()
      .then((list) => {
        if (active) setView({ state: 'ready', list });
      })
      .catch((error: unknown) => {
        if (active)
          setView(
            isSignedOut(error)
              ? { state: 'signed_out' }
              : { state: 'error', message: failureText(error) },
          );
      });
    return () => {
      active = false;
    };
  }, [tick]);

  useEffect(() => {
    if (view.state !== 'loading') headingRef.current?.focus();
  }, [view.state]);

  function reload() {
    setView({ state: 'loading' });
    setTick((value) => value + 1);
  }

  return (
    <section className="claims-page" aria-live="polite" aria-busy={view.state === 'loading'}>
      <h1 ref={headingRef} tabIndex={-1}>
        Your claims
      </h1>

      {view.state === 'loading' && <p role="status">Loading your claims…</p>}
      {view.state === 'signed_out' && (
        <>
          <p>Sign in with the merchant demo account to see your claims.</p>
          <ClaimsSignIn site="merchant" onSignedIn={reload} />
        </>
      )}
      {view.state === 'error' && (
        <>
          <p className="notice danger" role="alert">
            {view.message}
          </p>
          <button type="button" className="secondary" onClick={reload}>
            Try again
          </button>
        </>
      )}
      {view.state === 'ready' && !view.list.items.length && (
        <p>
          You have not filed any claims yet. <Link href="/claims/new">File a claim</Link>
        </p>
      )}
      {view.state === 'ready' && view.list.items.length > 0 && (
        <ul className="claims-rows">
          {view.list.items.map((item) => (
            <li key={item.handoffId}>
              <Link href={`/claims/${encodeURIComponent(item.handoffId)}`}>
                <strong>{item.orderReference}</strong>
                <span className="end">Filed {when(item.filedAt)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
