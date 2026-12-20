import type { HandoffDetail } from '@porden/contracts';
import type { Metadata } from 'next';
import Link from 'next/link';
import { listApprovals } from '../../lib/approver';
import { OfficeQueue } from '../office/queue';
import { ShopShell } from '../shop-shell';

export const metadata: Metadata = { title: 'Approvals | Wren & Ash' };
export const dynamic = 'force-dynamic';

export default async function Page() {
  let items: HandoffDetail[] = [];
  let error = '';
  try {
    items = (await listApprovals()).items;
  } catch (cause) {
    error = cause instanceof Error ? cause.message : 'The approvals list could not be loaded.';
  }
  return (
    <ShopShell>
      <section className="claims-page wide">
        <p>
          <Link href="/">Your order</Link>
        </p>
        <h1>Approvals</h1>
        <p>Decide one exact version of a claim before it goes to the courier.</p>
        {error ? (
          <p className="notice danger" role="alert">
            {error}
          </p>
        ) : (
          <OfficeQueue items={items} />
        )}
      </section>
    </ShopShell>
  );
}
