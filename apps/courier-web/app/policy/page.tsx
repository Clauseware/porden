import type { Metadata } from 'next';
import Link from 'next/link';
import { CourierShell } from '../courier-shell';
import PolicyPanel from './policy-panel';

export const metadata: Metadata = { title: 'Claims policy | Redwharf Couriers' };

export default function Page() {
  return (
    <CourierShell>
      <div className="claims-page">
        <p>
          <Link href="/">Ask a question</Link>
        </p>
        <PolicyPanel />
      </div>
    </CourierShell>
  );
}
