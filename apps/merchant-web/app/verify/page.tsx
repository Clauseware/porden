import type { Metadata } from 'next';
import Link from 'next/link';
import { ShopShell } from '../shop-shell';
import Verifier from './verifier';

export const metadata: Metadata = { title: 'Check a receipt | Wren & Ash' };

export default function Page() {
  return (
    <ShopShell>
      <section className="claims-page">
        <p>
          <Link href="/staff">Approvals</Link>
        </p>
        <Verifier embedded />
      </section>
    </ShopShell>
  );
}
