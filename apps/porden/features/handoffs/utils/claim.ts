import type { TaskTerms } from '@porden/contracts';
import { ClaimParameters, type Resolution } from '@porden/contracts/delivery-claims';

// Damaged-parcel claims carry their negotiated parameters in a canonical constraint line of the
// handoff terms (see apps/api/src/services/claim-terms.ts). The platform enforces the terms; the
// dashboard only reads them to present the claim in plain language.
export const claimParametersPrefix = 'Claim parameters (canonical): ';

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

/** Signed difference between two refunds in the same currency, or undefined when not comparable. */
export function refundDelta(before: Resolution, after: Resolution): MoneyDelta | undefined {
  if (before.remedy === 'reship' || after.remedy === 'reship') return undefined;
  if (before.currency !== after.currency) return undefined;
  const minor = after.amountMinor - before.amountMinor;
  return minor === 0 ? undefined : { minor, currency: after.currency };
}

export type MoneyDelta = { minor: number; currency: string };

export function signedMoney({ minor, currency }: MoneyDelta) {
  return `${minor > 0 ? '+' : '−'}${money(Math.abs(minor), currency)}`;
}

export const parcelClassLabel: Record<ClaimParameters['claim']['parcelClass'], string> = {
  standard: 'Standard',
  fragile: 'Fragile',
  electronics: 'Electronics',
};
