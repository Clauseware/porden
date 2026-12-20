import type { Metadata } from 'next';
import Link from 'next/link';
import Status from './status';
import { ShopShell } from '../../shop-shell';

export const metadata: Metadata = { title: 'Claim | Wren & Ash' };

export default async function Page({ params }: { params: Promise<{ handoffId: string }> }) {
  const { handoffId } = await params;
  return (
    <ShopShell>
      <div className="claims-page">
        <p>
          <Link href="/claims">Your claims</Link>
        </p>
        <Status handoffId={handoffId} />
      </div>
    </ShopShell>
  );
}
