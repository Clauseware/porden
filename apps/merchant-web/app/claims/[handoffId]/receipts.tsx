'use client';

import type { ClaimView } from '@porden/contracts/delivery-claims';
import { PordenError } from '@porden/sdk';
import { verifyReceipt } from '../../../../claims-client';
import { actionText, resolutionText, when } from '../copy';

export type Check =
  | { state: 'checking' }
  | { state: 'valid' }
  | { state: 'invalid' }
  | { state: 'not_checked'; message: string };

type Handoff = ClaimView['handoff'];
type Version = ClaimView['versions'][number];
type Receipt = Handoff['receipts'][number];

function versionParameters(versions: readonly Version[], version: number) {
  return versions.find(function match(item) {
    return item.version === version;
  })?.parameters;
}

function resolutionLine(parameters: Version['parameters'] | undefined) {
  if (!parameters) return undefined;
  return `${resolutionText(parameters.resolution)}.`;
}

function photoLine(filed: boolean, stored: boolean | undefined) {
  if (stored === true) return 'Photo provided';
  if (stored === false) return 'Photo not provided';
  return filed ? 'Photo provided' : 'Photo not provided';
}

function filedTerms(
  parameters: Version['parameters'] | undefined,
  photoStored: boolean | undefined,
) {
  if (!parameters) return undefined;
  return `${resolutionText(parameters.resolution)}. ${photoLine(parameters.claim.photoProvided, photoStored)}.`;
}

function clarificationFor(handoff: Handoff, version: number) {
  return handoff.clarifications.find(function match(item) {
    return item.version === version;
  });
}

function answeredClarification(handoff: Handoff, version: number) {
  return [...handoff.clarifications].reverse().find(function match(item) {
    return item.version === version && item.response !== undefined;
  });
}

function executionFor(handoff: Handoff, version: number) {
  return handoff.executions.find(function match(item) {
    return item.version === version;
  });
}

// Values come from the saved claim: version terms, the question and answer, and the case result.
function historyValue(
  handoff: Handoff,
  versions: readonly Version[],
  receipt: Receipt,
  photoStored: boolean | undefined,
) {
  const parameters = versionParameters(versions, receipt.version);
  const event = receipt.event;
  const resolution = resolutionLine(parameters);

  if (receipt.action === 'created') return filedTerms(parameters, photoStored);

  if (
    receipt.action === 'authorized' ||
    receipt.action === 'accepted' ||
    receipt.action === 'revision_proposed' ||
    receipt.action === 'revision_approved' ||
    receipt.action === 'revision_rejected'
  ) {
    return resolution;
  }

  if (receipt.action === 'clarification_requested') {
    if (event?.type === 'clarification_requested') return event.clarification.reason;
    return clarificationFor(handoff, receipt.version)?.reason;
  }

  if (receipt.action === 'clarification_resolved') {
    const answer =
      event?.type === 'clarification_resolved'
        ? event.response
        : answeredClarification(handoff, receipt.version)?.response;
    if (photoStored && parameters && !parameters.claim.photoProvided) {
      return answer ? `${answer} Photo stored.` : 'Photo stored.';
    }
    return answer;
  }

  if (receipt.action === 'execution_reserved') {
    if (event?.type === 'execution_reserved') {
      return [resolution, `Case ${event.execution.operationReference}.`].filter(Boolean).join(' ');
    }
    const execution = executionFor(handoff, receipt.version);
    if (execution) {
      return [resolution, `Case ${execution.operationReference}.`].filter(Boolean).join(' ');
    }
    return resolution;
  }

  if (receipt.action === 'execution_settled') {
    if (event?.type === 'execution_settled') {
      const result = event.outcome === 'completed' ? 'Case sent' : 'Case failed';
      return [resolution, `${result}: ${event.resultReference}`].filter(Boolean).join(' ');
    }
    const execution = executionFor(handoff, receipt.version);
    if (execution?.resultReference) {
      return [resolution, execution.resultReference].filter(Boolean).join(' ');
    }
    return resolution;
  }

  if (receipt.action === 'completed') {
    if (event?.type === 'completion') {
      const unmet = event.criterionResults.filter(function unmetItem(item) {
        return !item.met;
      });
      if (unmet.length === 0) {
        return [resolution, 'All acceptance criteria met.'].filter(Boolean).join(' ');
      }
      return unmet
        .map(function reason(item) {
          return item.reason;
        })
        .filter(function present(reason) {
          return Boolean(reason);
        })
        .join(' ');
    }
    return resolution;
  }

  return receipt.note ?? resolution;
}

// "Signature valid" is shown only after this site's public verifier says so. Keys that cannot be
// reached mean "not checked", never "not valid".
export async function checkReceipt(signedReceipt: string): Promise<Check> {
  try {
    const result = await verifyReceipt(signedReceipt);
    return result.valid ? { state: 'valid' } : { state: 'invalid' };
  } catch (error) {
    const limited =
      error instanceof PordenError && (error.status === 429 || error.code === 'RATE_LIMITED');
    return {
      state: 'not_checked',
      message: limited
        ? 'Too many checks. Try again in a minute.'
        : 'Not checked: this site could not reach the issuer’s keys.',
    };
  }
}

function CheckText({ check }: { check: Check | undefined }) {
  if (!check) return null;
  if (check.state === 'checking') return 'Verifying…';
  if (check.state === 'valid') return <span className="claims-valid">Signature valid</span>;
  if (check.state === 'invalid') return <span className="claims-invalid">Not valid</span>;
  return check.message;
}

export function History(props: {
  handoff: Handoff;
  versions: ClaimView['versions'];
  photoStored: boolean | undefined;
  checks: ReadonlyMap<string, Check>;
}) {
  const { handoff, versions, photoStored, checks } = props;
  const receipts = [...handoff.receipts].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  return (
    <section className="claims-section" aria-labelledby="history-title">
      <h2 id="history-title">History</h2>
      {receipts.length === 0 ? (
        <p className="hint">Nothing is recorded yet.</p>
      ) : (
        <ol className="claims-rows">
          {receipts.map((receipt) => {
            const value = historyValue(handoff, versions, receipt, photoStored);
            return (
              <li key={receipt.receiptId}>
                <span>
                  <strong>{actionText(receipt.action)}</strong>
                  {value ? <span className="hint">{value}</span> : null}
                  <span className="hint">
                    {receipt.organizationId === handoff.senderOrganizationId ? 'You' : 'Courier'} ·
                    version {receipt.version} · {when(receipt.occurredAt)}
                  </span>
                </span>
                <span className="end" role="status">
                  {checks.get(receipt.receiptId)?.state !== 'valid' && (
                    <CheckText check={checks.get(receipt.receiptId)} />
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
