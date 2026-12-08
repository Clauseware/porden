import type { HandoffDetail, Principal } from '@porden/contracts';
import { readClaim } from './claim';
import { claimComparison } from './claim-rows';
import { formatTime, humanize } from './format';
import { termsView } from './terms-view';

export type Decision = 'approve' | 'reject' | 'cancel';

const cancellable: HandoffDetail['status'][] = [
  'draft',
  'approved',
  'accepted',
  'awaiting_approval',
];

function explanation(status: HandoffDetail['status']) {
  if (status === 'awaiting_approval')
    return 'Execution is blocked until you approve or reject the proposed version.';
  if (status === 'draft')
    return 'Nothing is sent to the receiver until the original terms are approved.';
  if (status === 'accepted')
    return 'The accepted current version is authorized at the Porden API boundary.';
  return 'This handoff is not currently eligible for execution.';
}

export type HandoffView = ReturnType<typeof handoffView>;

/** Everything the detail page shows and allows, derived from the handoff and who is looking. */
export function handoffView(detail: HandoffDetail, history: HandoffDetail[], principal: Principal) {
  const revision = detail.revisions.find((item) => item.id === detail.pendingRevisionId);
  const current = detail.versions.find((item) => item.version === detail.currentVersion);
  const proposed = detail.versions.find((item) => item.version === revision?.proposedVersion);
  if (!current) return { kind: 'missing' as const, version: detail.currentVersion };

  const ownSender = principal.organizationId === detail.senderOrganizationId;
  const canApprove = principal.kind === 'human' && principal.role === 'approver';
  const needsDecision = ownSender && canApprove && (detail.status === 'draft' || Boolean(revision));
  const decisionVersion = revision?.proposedVersion ?? detail.currentVersion;

  const currentClaim = readClaim(current.terms);
  const proposedClaim = proposed ? readClaim(proposed.terms) : undefined;
  const isClaim = currentClaim.kind === 'claim';
  const unreadable = currentClaim.kind === 'unreadable' || proposedClaim?.kind === 'unreadable';
  const claim =
    currentClaim.kind === 'claim' && !unreadable
      ? claimComparison(
          { version: current.version, parameters: currentClaim.parameters },
          proposed && proposedClaim?.kind === 'claim'
            ? { version: proposed.version, parameters: proposedClaim.parameters }
            : undefined,
          revision?.reason,
        )
      : undefined;

  return {
    kind: 'ready' as const,
    title:
      currentClaim.kind === 'claim'
        ? `Claim for order ${currentClaim.parameters.claim.orderReference}`
        : current.terms.goal,
    parties: `${detail.senderName} → ${detail.receiverName}`,
    status: detail.status,
    unreadable,
    claim,
    terms: {
      current: {
        title: `${proposed ? 'Previously authorized terms' : 'Current terms'} · version ${current.version}`,
        terms: termsView(current.terms),
      },
      proposed:
        proposed && revision
          ? {
              title: `Proposed terms · version ${proposed.version}`,
              proposedAt: `Proposed ${formatTime(revision.createdAt)}`,
              reason: revision.reason,
              terms: termsView(proposed.terms),
            }
          : undefined,
    },
    /** Claims show their comparison first; the full terms stay available under it. */
    fullTerms: isClaim
      ? [current, ...(proposed ? [proposed] : [])].map((item) => termsView(item.terms))
      : [],
    versions: detail.versions.map((item) => {
      const reading = readClaim(item.terms);
      return {
        key: item.version,
        label: `Version ${item.version}`,
        detail: `${formatTime(item.createdAt)}${reading.kind === 'claim' ? ` · ${humanize(reading.parameters.resolution.remedy)}` : ''}`,
      };
    }),
    revisions: detail.revisions.map((item) => ({
      key: item.id,
      text: `Revision to version ${item.proposedVersion}: ${item.status}${item.decidedAt ? ` · decided ${formatTime(item.decidedAt)}` : ''}`,
    })),
    receipts: detail.receipts.map((receipt) => ({
      key: receipt.receiptId,
      action: humanize(receipt.action),
      meta: `· version ${receipt.version} · ${formatTime(receipt.occurredAt)}`,
      by: `By ${receipt.principalKind}${receipt.note ? ` · ${receipt.note}` : ''}`,
    })),
    workflow: history.map((item) => ({
      key: item.id,
      href: `/dashboard/handoffs/${item.id}`,
      label: `${item.senderName} → ${item.receiverName}: ${item.goal}`,
      meta: `· ${humanize(item.status)} · ${formatTime(item.createdAt)}`,
    })),
    technical: [
      { label: 'Handoff', value: detail.id },
      { label: 'Workflow', value: detail.workflowId },
      ...detail.versions.map((item) => ({
        label: `Version ${item.version} terms digest`,
        value: item.termsSha256,
      })),
      ...detail.receipts.map((receipt) => ({
        label: `Signed receipt ${receipt.receiptId} (${humanize(receipt.action)}, principal ${receipt.principalId})`,
        value: receipt.signedReceipt,
      })),
    ],
    decision: {
      title: needsDecision ? 'Decide exact terms' : 'Decision',
      explanation: explanation(detail.status),
      status: humanize(detail.status),
      currentVersion: String(detail.currentVersion),
      approvedVersion: String(detail.approvedVersion ?? 'None'),
      acceptedVersion: String(detail.acceptedVersion ?? 'None'),
      needsDecision,
      reviewKey: `${detail.id}:${decisionVersion}:${revision?.id ?? 'original'}`,
      reviewLabel: `I reviewed version ${decisionVersion}${
        isClaim
          ? ', its resolution and the claim details.'
          : ', its constraints, acceptance criteria and evidence.'
      }`,
      approveLabel: `Approve version ${decisionVersion}`,
      rejectLabel: revision ? 'Reject revision' : 'Decline original request',
      rejectHint: revision
        ? `Rejecting keeps version ${detail.currentVersion} as the authorized terms.`
        : undefined,
      canCancel: ownSender && cancellable.includes(detail.status),
    },
  };
}
