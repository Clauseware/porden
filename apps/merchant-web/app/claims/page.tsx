import type { Metadata } from 'next';
import Link from 'next/link';
import ClaimList from './claim-list';
import { ShopShell } from '../shop-shell';

export const metadata: Metadata = { title: 'Your claims | Wren & Ash' };

export default function Page() {
  return (
    <ShopShell>
      <p>
        <Link href="/">Your order</Link>
      </p>
      <ClaimList />
    </ShopShell>
  );
}
