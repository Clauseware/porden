import type { ClaimParameters } from '@porden/contracts/delivery-claims';
import {
  describeResolution,
  money,
  parcelClassLabel,
  refundDelta,
  remedyLabel,
  resolutionAmount,
  signedMoney,
} from './claim';

type ClaimVersion = { version: number; parameters: ClaimParameters };

function rows({ claim, resolution }: ClaimParameters) {
  return [
    { label: 'Remedy', value: remedyLabel(resolution) },
    { label: 'Refund amount', value: resolutionAmount(resolution) },
    { label: 'Order', value: claim.orderReference },
    { label: 'Parcel class', value: parcelClassLabel[claim.parcelClass] },
    { label: 'Declared value', value: money(claim.declaredValueMinor, claim.currency) },
    { label: 'Photo of damage', value: claim.photoProvided ? 'Provided' : 'Not provided' },
  ];
}

export type ClaimComparisonView =
  | {
      kind: 'single';
      description: string;
      resolution: string;
      rows: { label: string; value: string }[];
    }
  | {
      kind: 'counter';
      description: string;
      beforeVersion: number;
      afterVersion: number;
      before: string;
      after: string;
      change?: string;
      reason?: string;
      rows: { label: string; before: string; after: string; changed: boolean }[];
    };

/** A claim on its own, or a counter-offer against it, row by row in plain language. */
export function claimComparison(
  before: ClaimVersion,
  after?: ClaimVersion,
  reason?: string,
): ClaimComparisonView {
  const beforeRows = rows(before.parameters);
  const delta = after && refundDelta(before.parameters.resolution, after.parameters.resolution);
  if (!after)
    return {
      kind: 'single',
      description: `Order ${before.parameters.claim.orderReference} · version ${before.version}`,
      resolution: describeResolution(before.parameters.resolution),
      rows: beforeRows,
    };
  return {
    kind: 'counter',
    description: `Order ${after.parameters.claim.orderReference} · version ${before.version} → version ${after.version}`,
    beforeVersion: before.version,
    afterVersion: after.version,
    before: describeResolution(before.parameters.resolution),
    after: describeResolution(after.parameters.resolution),
    change: delta && signedMoney(delta),
    reason,
    rows: rows(after.parameters).map((row, index) => ({
      label: row.label,
      before: beforeRows[index].value,
      after: row.value,
      changed: beforeRows[index].value !== row.value,
    })),
  };
}
