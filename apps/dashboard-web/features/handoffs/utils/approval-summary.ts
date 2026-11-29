import type { HandoffDetail } from '@porden/contracts';
import { describeResolution, readClaim } from './claim';
import { formatTime } from './format';

/** One line an approver can scan in the inbox: the claim change, or the generic request kind. */
function summary(item: HandoffDetail) {
  const revision = item.revisions.find((entry) => entry.id === item.pendingRevisionId);
  const current = item.versions.find((entry) => entry.version === item.currentVersion);
  const proposed = item.versions.find((entry) => entry.version === revision?.proposedVersion);
  const before = current ? readClaim(current.terms) : undefined;
  const after = proposed ? readClaim(proposed.terms) : undefined;
  if (before?.kind === 'claim') {
    const title = `Order ${before.parameters.claim.orderReference}`;
    if (after?.kind === 'claim')
      return {
        title: `${title} · ${item.receiverName} counter-offer`,
        change: `${describeResolution(before.parameters.resolution)} → ${describeResolution(after.parameters.resolution)}`,
      };
    if (!revision)
      return {
        title: `${title} · new claim`,
        change: describeResolution(before.parameters.resolution),
      };
  }
  return {
    title: item.goal,
    change: revision
      ? 'Changed terms awaiting authorization'
      : 'Original terms awaiting authorization',
  };
}

export type ApprovalCard = ReturnType<typeof approvalCard>;

export function approvalCard(item: HandoffDetail) {
  return {
    id: item.id,
    href: `/handoffs/${item.id}`,
    ...summary(item),
    parties: `${item.senderName} → ${item.receiverName} · updated ${formatTime(item.updatedAt)}`,
    status: item.status,
  };
}
