'use client';

import type { HandoffDetail } from '@porden/contracts';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ClaimPhoto from '../../../claim-photo';
import { decideOfficeClaim } from './actions';
import { claimComparison, readClaim } from './claim';

type Outcome =
  | { state: 'idle' }
  | { state: 'working' }
  | { state: 'done'; text: string }
  | { state: 'refused'; text: string }
  | { state: 'unknown'; text: string };

export default function OfficeDecision({ handoff }: { handoff: HandoffDetail }) {
  const router = useRouter();
  const revision = handoff.revisions.find((item) => item.id === handoff.pendingRevisionId);
  const current = handoff.versions.find((item) => item.version === handoff.currentVersion);
  const proposed = revision
    ? handoff.versions.find((item) => item.version === revision.proposedVersion)
    : undefined;
  const currentClaim = current ? readClaim(current.terms) : { kind: 'not_claim' as const };
  const proposedClaim = proposed ? readClaim(proposed.terms) : undefined;
  const comparison =
    currentClaim.kind === 'claim'
      ? claimComparison(
          currentClaim.parameters,
          proposedClaim?.kind === 'claim' ? proposedClaim.parameters : undefined,
          revision?.reason,
        )
      : undefined;
  const version = revision?.proposedVersion ?? handoff.currentVersion;
  const needsDecision = handoff.status === 'draft' || Boolean(revision);
  const [reviewed, setReviewed] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({ state: 'idle' });

  async function decide(decision: 'approved' | 'rejected') {
    setOutcome({ state: 'working' });
    try {
      const result = await decideOfficeClaim({
        handoffId: handoff.id,
        version,
        revisionId: revision?.id,
        decision,
      });
      if (result.ok) {
        setOutcome({
          state: 'done',
          text:
            decision === 'approved'
              ? `Version ${version} is approved.`
              : `Version ${version} is refused. Nothing was sent to the courier.`,
        });
        router.refresh();
        return;
      }
      setOutcome({
        state: 'refused',
        text: `The server refused this decision. Nothing changed. Reference: ${result.code}.`,
      });
    } catch {
      setOutcome({
        state: 'unknown',
        text: 'The outcome is not known. Reload this page to see what the server recorded. Nothing is sent again automatically.',
      });
    }
  }

  return (
    <section className="claims-page">
      <h1>
        {currentClaim.kind === 'claim'
          ? `Claim for order ${currentClaim.parameters.claim.orderReference}`
          : handoff.goal}
      </h1>
      <p className="claims-status">
        {needsDecision ? `Decide version ${version}` : 'No decision is waiting'}
      </p>
      <p className="verified-by">Checked by Porden</p>
      <ClaimPhoto src={`/api/v1/claims/${encodeURIComponent(handoff.id)}/photo`} />

      {comparison?.kind === 'single' && (
        <div className="claims-step">
          <h2>Version {handoff.currentVersion}</h2>
          <p>{comparison.resolution}</p>
          <dl>
            {comparison.rows.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {comparison?.kind === 'counter' && (
        <div className="claims-step">
          <h2>
            Version {handoff.currentVersion} next to version {version}
          </h2>
          <p>
            {comparison.before} → {comparison.after}
          </p>
          {comparison.reason && <p>{comparison.reason}</p>}
          <table className="compare">
            <thead>
              <tr>
                <th>Field</th>
                <th>Version {handoff.currentVersion}</th>
                <th>Version {version}</th>
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map((row) => (
                <tr key={row.label} className={row.changed ? 'changed' : undefined}>
                  <th scope="row">{row.label}</th>
                  <td>{row.before}</td>
                  <td>
                    {row.after}
                    {row.changed ? ' · changed' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {needsDecision && (
        <div className="claims-step">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={reviewed}
              onChange={(event) => setReviewed(event.target.checked)}
            />
            I read version {version} and the claim details.
          </label>
          <div className="actions">
            <button
              type="button"
              disabled={!reviewed || outcome.state === 'working' || outcome.state === 'unknown'}
              onClick={() => void decide('approved')}
            >
              Approve version {version}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!reviewed || outcome.state === 'working' || outcome.state === 'unknown'}
              onClick={() => void decide('rejected')}
            >
              Refuse version {version}
            </button>
          </div>
        </div>
      )}

      <div aria-live="polite">
        {outcome.state === 'working' && <p role="status">Recording the decision…</p>}
        {outcome.state === 'done' && <p role="status">{outcome.text}</p>}
        {outcome.state === 'refused' && (
          <p className="notice danger" role="alert">
            {outcome.text}
          </p>
        )}
        {outcome.state === 'unknown' && (
          <p className="notice" role="status">
            {outcome.text}
          </p>
        )}
      </div>
    </section>
  );
}
