import type { HandoffDetail, TaskTerms } from '@porden/contracts';
import { describeResolution, readClaim, refundDelta, signedMoney, type MoneyDelta } from './claim';

const hour = 3_600_000;

function waitingLabel(hours: number) {
  if (hours < 1) return 'Under 1 hour';
  if (hours < 24) return hours === 1 ? '1 hour' : `${hours} hours`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day' : `${days} days`;
}

/** What one version asks for, in a few words. */
function offer(terms: TaskTerms) {
  const claim = readClaim(terms);
  if (claim.kind === 'claim') return describeResolution(claim.parameters.resolution);
  if (claim.kind === 'unreadable') return 'Unreadable claim';
  return terms.budget
    ? `Budget ${(terms.budget.amountMinor / 100).toFixed(2)} ${terms.budget.currency}`
    : 'No budget';
}

/** The money difference between two versions, when both state money in the same currency. */
function moneyDelta(before: TaskTerms, after: TaskTerms): MoneyDelta | undefined {
  const left = readClaim(before);
  const right = readClaim(after);
  if (left.kind === 'claim' && right.kind === 'claim')
    return refundDelta(left.parameters.resolution, right.parameters.resolution);
  if (left.kind !== 'not_claim' || right.kind !== 'not_claim') return undefined;
  if (!before.budget || !after.budget || before.budget.currency !== after.budget.currency)
    return undefined;
  const minor = after.budget.amountMinor - before.budget.amountMinor;
  return minor === 0 ? undefined : { minor, currency: after.budget.currency };
}

export type ApprovalRow = ReturnType<typeof approvalRow>;

/** One request waiting for a decision, with the values the inbox shows and sorts by. */
export function approvalRow(item: HandoffDetail, now: number) {
  const revision = item.revisions.find((entry) => entry.id === item.pendingRevisionId);
  const current = item.versions.find((entry) => entry.version === item.currentVersion);
  const proposed = item.versions.find((entry) => entry.version === revision?.proposedVersion);
  const claim = current ? readClaim(current.terms) : undefined;
  const before = revision && current ? offer(current.terms) : undefined;
  const subject = revision ? proposed : current;
  const after = subject ? offer(subject.terms) : 'Missing terms';
  const delta = current && proposed ? moneyDelta(current.terms, proposed.terms) : undefined;
  const since = Date.parse(revision?.createdAt ?? item.createdAt);
  const hours = Math.max(0, Math.floor((now - since) / hour));
  return {
    id: item.id,
    href: `/dashboard/handoffs/${item.id}`,
    title: claim?.kind === 'claim' ? `Order ${claim.parameters.claim.orderReference}` : item.goal,
    before: before ?? 'New request',
    // Other terms can change while the headline offer stays the same.
    after: before !== undefined && before === after ? 'Changed terms' : after,
    deltaMinor: delta?.minor,
    difference: delta ? signedMoney(delta) : undefined,
    since,
    waiting: waitingLabel(hours),
    overdue: hours >= 24,
  };
}

export type ApprovalSort = { by: 'waiting' | 'difference'; ascending: boolean };

/** Sorts the inbox. Requests without a money difference always come last when sorting by it. */
export function sortApprovals(rows: ApprovalRow[], sort: ApprovalSort) {
  const direction = sort.ascending ? 1 : -1;
  return [...rows].sort((a, b) => {
    // The longest wait is the earliest start.
    if (sort.by === 'waiting') return direction * (b.since - a.since);
    if (a.deltaMinor === undefined || b.deltaMinor === undefined)
      return Number(a.deltaMinor === undefined) - Number(b.deltaMinor === undefined);
    return direction * (a.deltaMinor - b.deltaMinor);
  });
}
