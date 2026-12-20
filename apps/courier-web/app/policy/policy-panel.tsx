'use client';

import { ClaimPolicy } from '@porden/contracts/delivery-claims';
import { useEffect, useState } from 'react';

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; policy: ClaimPolicy };

function money(amountMinor: number, currency: string) {
  return `${(amountMinor / 100).toFixed(2)} ${currency}`;
}

export default function PolicyPanel() {
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  useEffect(() => {
    let active = true;
    fetch('/api/v1/claim-policy')
      .then(async (response) => {
        const parsed = ClaimPolicy.safeParse(await response.json());
        if (!response.ok || !parsed.success)
          throw new Error('The claims policy could not be loaded.');
        if (active) setLoad({ state: 'ready', policy: parsed.data });
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setLoad({
          state: 'error',
          message:
            cause instanceof Error ? cause.message : 'The claims policy could not be loaded.',
        });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="claims-page">
      <h1>Claims policy</h1>
      <p>These are the rules for a damage claim.</p>
      {load.state === 'loading' && <p role="status">Loading the claims policy…</p>}
      {load.state === 'error' && (
        <p className="notice danger" role="alert">
          {load.message}
        </p>
      )}
      {load.state === 'ready' && (
        <dl className="policy-list">
          <div>
            <dt>Photo needed above</dt>
            <dd>{money(load.policy.photoRequiredAboveMinor, load.policy.currency)}</dd>
          </div>
          <div>
            <dt>Most we pay, fragile parcel</dt>
            <dd>{money(load.policy.maxRefundMinor.fragile, load.policy.currency)}</dd>
          </div>
          <div>
            <dt>Most we pay, standard parcel</dt>
            <dd>{money(load.policy.maxRefundMinor.standard, load.policy.currency)}</dd>
          </div>
          <div>
            <dt>Most we pay, electronics</dt>
            <dd>{money(load.policy.maxRefundMinor.electronics, load.policy.currency)}</dd>
          </div>
          <div>
            <dt>We can send a replacement for</dt>
            <dd>{load.policy.reshipClasses.join(' and ')}</dd>
          </div>
        </dl>
      )}
      <p>
        UPS and FedEx ask for damage claims within 60 days, with photos of the damage.{' '}
        <a href="https://www.ups.com/us/en/support/file-a-claim">UPS claims</a>
        {' · '}
        <a href="https://www.fedex.com/en-us/customer-support/claims.html">FedEx claims</a>
      </p>
    </section>
  );
}
