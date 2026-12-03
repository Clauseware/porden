'use client';

import type { ClaimView } from '@porden/contracts/delivery-claims';
import { PordenError } from '@porden/sdk';
import { verifyReceipt } from '../../../../claims-client';
import { actionText, RECEIPT_NOTICE, when } from '../copy';

export type Check =
  | { state: 'checking' }
  | { state: 'valid' }
  | { state: 'invalid' }
  | { state: 'not_checked'; message: string };

type Handoff = ClaimView['handoff'];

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
        : 'Not checked: the issuer’s keys could not be reached.',
    };
  }
}

function CheckText({ check }: { check: Check | undefined }) {
  if (!check) return null;
  if (check.state === 'checking') return 'Checking…';
  if (check.state === 'valid') return <span className="claims-valid">Signature valid</span>;
  if (check.state === 'invalid') return <span className="claims-invalid">Not valid</span>;
  return check.message;
}

export function History(props: {
  handoff: Handoff;
  checks: ReadonlyMap<string, Check>;
  onCheckAll: () => void;
}) {
  const { handoff, checks } = props;
  const receipts = [...handoff.receipts].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const latest = receipts.at(-1);
  const checking = receipts.some((receipt) => checks.get(receipt.receiptId)?.state === 'checking');
  return (
    <section className="claims-section" aria-labelledby="history-title">
      <div className="claims-head">
        <h2 id="history-title">History</h2>
        {receipts.length > 0 && (
          <button
            type="button"
            className="secondary"
            disabled={checking}
            onClick={props.onCheckAll}
          >
            {checking ? 'Checking…' : 'Check receipts'}
          </button>
        )}
      </div>
      {receipts.length === 0 ? (
        <p className="hint">Nothing is recorded yet.</p>
      ) : (
        <ol className="claims-rows">
          {receipts.map((receipt) => (
            <li key={receipt.receiptId}>
              <span>
                <strong>{actionText(receipt.action)}</strong>
                <span className="hint">
                  {receipt.organizationId === handoff.senderOrganizationId ? 'You' : 'Courier'} ·
                  version {receipt.version} · {when(receipt.occurredAt)}
                </span>
              </span>
              <span className="end" role="status">
                <CheckText check={checks.get(receipt.receiptId)} />
              </span>
            </li>
          ))}
        </ol>
      )}
      {latest && (
        <p>
          <a href={`/verify#${latest.signedReceipt}`} target="_blank" rel="noreferrer">
            Try to break a receipt (new tab)
          </a>
          . It opens the latest receipt in the checker: change one character and it stops being
          valid.
        </p>
      )}
      <p className="hint">{RECEIPT_NOTICE}</p>
    </section>
  );
}
