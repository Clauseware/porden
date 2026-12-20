import type { TaskTerms } from '@porden/contracts';
import { ClaimParameters, type Resolution } from '@porden/contracts/delivery-claims';

const claimParametersPrefix = 'Claim parameters (canonical): ';

export type ClaimReading =
  | { kind: 'claim'; parameters: ClaimParameters }
  | { kind: 'not_claim' }
  | { kind: 'unreadable' };

export function readClaim(terms: TaskTerms): ClaimReading {
  const line = terms.constraints.find((item) => item.startsWith(claimParametersPrefix));
  if (line === undefined) return { kind: 'not_claim' };
  let value: unknown;
  try {
    value = JSON.parse(line.slice(claimParametersPrefix.length));
  } catch {
    return { kind: 'unreadable' };
  }
  const parsed = ClaimParameters.safeParse(value);
  return parsed.success ? { kind: 'claim', parameters: parsed.data } : { kind: 'unreadable' };
}

export function money(amountMinor: number, currency: string) {
  return `${(amountMinor / 100).toFixed(2)} ${currency}`;
}

export function remedyLabel(resolution: Resolution) {
  if (resolution.remedy === 'reship') return 'Reship the order';
  return resolution.remedy === 'full_refund' ? 'Full refund' : 'Partial refund';
}

export function resolutionAmount(resolution: Resolution) {
  return resolution.remedy === 'reship'
    ? 'No refund'
    : money(resolution.amountMinor, resolution.currency);
}

export function describeResolution(resolution: Resolution) {
  return resolution.remedy === 'reship'
    ? remedyLabel(resolution)
    : `${remedyLabel(resolution)} ${resolutionAmount(resolution)}`;
}

const parcelClassLabel: Record<ClaimParameters['claim']['parcelClass'], string> = {
  standard: 'Standard',
  fragile: 'Fragile',
  electronics: 'Electronics',
};

function rows({ claim, resolution }: ClaimParameters) {
  return [
    { label: 'Remedy', value: remedyLabel(resolution) },
    { label: 'Refund amount', value: resolutionAmount(resolution) },
    { label: 'Order', value: claim.orderReference },
    { label: 'Parcel class', value: parcelClassLabel[claim.parcelClass] },
    { label: 'Item value', value: money(claim.declaredValueMinor, claim.currency) },
    { label: 'Photo of damage', value: claim.photoProvided ? 'Provided' : 'Not provided' },
  ];
}

export function plainReason(reason: string) {
  return reason.replace(/\s*\([A-Z0-9_]+\)/g, '').trim();
}

export function claimComparison(before: ClaimParameters, after?: ClaimParameters, reason?: string) {
  const beforeRows = rows(before);
  if (!after)
    return {
      kind: 'single' as const,
      resolution: describeResolution(before.resolution),
      rows: beforeRows,
    };
  return {
    kind: 'counter' as const,
    before: describeResolution(before.resolution),
    after: describeResolution(after.resolution),
    reason: reason ? plainReason(reason) : undefined,
    rows: rows(after).map((row, index) => ({
      label: row.label,
      before: beforeRows[index]?.value ?? '',
      after: row.value,
      changed: beforeRows[index]?.value !== row.value,
    })),
  };
}
