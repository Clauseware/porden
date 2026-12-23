'use client';

import type { HandoffDetail } from '@porden/contracts';
import Link from 'next/link';
import { describeResolution, readClaim } from './claim';

export function OfficeQueue({ items }: { items: HandoffDetail[] }) {
  if (items.length === 0) {
    return <p>No claims need a decision.</p>;
  }
  return (
    <ul className="claims-rows">
      {items.map((item) => {
        const current = item.versions.find((version) => version.version === item.currentVersion);
        const reading = current ? readClaim(current.terms) : { kind: 'not_claim' as const };
        const label =
          reading.kind === 'claim'
            ? `Order ${reading.parameters.claim.orderReference}: ${describeResolution(reading.parameters.resolution)}`
            : item.goal;
        return (
          <li key={item.id}>
            <Link href={`/office/${encodeURIComponent(item.id)}`}>
              <strong>{label}</strong>
              <span className="end">Version {item.currentVersion}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
