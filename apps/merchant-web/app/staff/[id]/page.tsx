import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getHandoff } from '../../../lib/approver';
import OfficeDecision from '../../office/decision';
import { ShopShell } from '../../shop-shell';

export const metadata: Metadata = { title: 'Decide a claim | Wren & Ash' };
export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const handoff = await getHandoff(id);
  if (!handoff) notFound();
  return (
    <ShopShell>
      <section className="claims-page">
        <p>
          <Link href="/staff">Approvals</Link>
        </p>
        <OfficeDecision handoff={handoff} />
      </section>
    </ShopShell>
  );
}
