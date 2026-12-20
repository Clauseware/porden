import type { Metadata } from 'next';
import Link from 'next/link';
import { ShopShell } from '../../shop-shell';
import FileClaim from './file-claim';

export const metadata: Metadata = { title: 'Report a problem | Wren & Ash' };

export default function Page() {
  return (
    <ShopShell>
      <p>
        <Link href="/">Your order</Link>
      </p>
      <FileClaim />
    </ShopShell>
  );
}
