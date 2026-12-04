'use client';

import type { ClaimInbox, ClaimStage } from '@porden/contracts/delivery-claims';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { createCourierClaimsClient } from '../../../claims-client';
import ClaimsSignIn from '../../../claims-sign-in';
import { failureText, isSignedOut, resolutionText, STAGE_LABEL, when } from './copy';

const LIMIT = 50;
const REFRESH_MS = 5_000;

const GROUPS: readonly { title: string; stages: readonly ClaimStage[] }[] = [
  { title: 'Needs your action', stages: ['review', 'execution_unresolved', 'ready_to_complete'] },
  {
    title: 'Waiting for the merchant',
    stages: ['waiting_for_customer', 'waiting_for_merchant_approval', 'waiting_for_execution'],
  },
  { title: 'Closed', stages: ['closed'] },
];

type View =
  | { state: 'loading' }
  | { state: 'signed_out' }
  | { state: 'error'; message: string }
  | { state: 'ready'; inbox: ClaimInbox };

export default function Inbox() {
  const [client] = useState(() => createCourierClaimsClient());
  const [page, setPage] = useState(1);
  const [view, setView] = useState<View>({ state: 'loading' });
  const [tick, setTick] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [stale, setStale] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let active = true;
    const run = async () => {
      try {
        const inbox = await client.inbox({ page, limit: LIMIT });
        if (!active) return;
        setStale(false);
        setView({ state: 'ready', inbox });
      } catch (error) {
        if (!active) return;
        // A background refresh that fails keeps the last list on screen and says it is out of date.
        setStale(true);
        setView((previous) => {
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
  }, [client, page, tick, refresh]);

  // New claims arrive from the merchant, so the list keeps itself current.
  const ready = view.state === 'ready';
  useEffect(() => {
    if (!ready) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setRefresh((value) => value + 1);
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [ready]);

  function reload() {
    setView({ state: 'loading' });
    setTick((value) => value + 1);
  }
  function go(target: number) {
    setView({ state: 'loading' });
    setPage(target);
  }

  // After the list changes, focus the title so the new state is read out.
  useEffect(() => {
    if (view.state !== 'loading') headingRef.current?.focus();
  }, [view.state, page]);

  const inbox = view.state === 'ready' ? view.inbox : undefined;
  const hasNext = inbox ? inbox.page * inbox.limit < inbox.totalReceived : false;

  return (
    <section className="claims-page" aria-busy={view.state === 'loading'}>
      <h1 ref={headingRef} tabIndex={-1}>
        Claims inbox
      </h1>

      {view.state === 'loading' && <p role="status">Loading claims…</p>}
      {view.state === 'signed_out' && (
        <>
          <p>Sign in with the courier demo account to see received claims.</p>
          <ClaimsSignIn site="courier" onSignedIn={reload} />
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

      {inbox && (
        <>
          {stale && (
            <p className="hint" role="status">
              This list could not refresh. It will try again.
            </p>
          )}
          {inbox.items.length === 0 && (
            <p>No claims yet. A claim appears here when the merchant files one.</p>
          )}
          {GROUPS.map((group) => {
            const rows = inbox.items.filter((item) => group.stages.includes(item.stage));
            if (rows.length === 0) return null;
            return (
              <section className="claims-section" key={group.title}>
                <h2>{group.title}</h2>
                <ul className="claims-rows">
                  {rows.map((item) => (
                    <li key={item.handoff.id}>
                      <Link href={`/claims/${encodeURIComponent(item.handoff.id)}`}>
                        <span>
                          <strong>{item.current.claim.orderReference}</strong>
                          <span className="hint">{resolutionText(item.current.resolution)}</span>
                        </span>
                        <span className="end">
                          {STAGE_LABEL[item.stage]}
                          <span className="hint">Updated {when(item.handoff.updatedAt)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}

          {(page > 1 || hasNext) && (
            <div className="claims-head">
              <p className="hint">
                Page {inbox.page}. Read {inbox.scanned} of {inbox.totalReceived} received handoffs.
              </p>
              <div className="actions">
                <button
                  type="button"
                  className="secondary"
                  disabled={page <= 1}
                  onClick={() => go(page - 1)}
                >
                  Previous page
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={!hasNext}
                  onClick={() => go(page + 1)}
                >
                  Next page
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
