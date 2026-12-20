import type { Metadata } from 'next';
import Link from 'next/link';
import Review from '../../claims/[handoffId]/review';
import { CourierShell } from '../../courier-shell';

export const metadata: Metadata = { title: 'Claim review | Redwharf Couriers' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <CourierShell>
      <div className="claims-page">
        <p>
          <Link href="/desk">Claims desk</Link>
        </p>
        <Review handoffId={id} />
      </div>
    </CourierShell>
  );
}
