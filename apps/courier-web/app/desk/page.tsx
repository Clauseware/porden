import type { Metadata } from 'next';
import Link from 'next/link';
import Inbox from '../claims/inbox';
import { CourierShell } from '../courier-shell';

export const metadata: Metadata = { title: 'Claims desk | Redwharf Couriers' };

export default function Page() {
  return (
    <CourierShell>
      <p>
        <Link href="/">Ask a question</Link>
      </p>
      <Inbox />
    </CourierShell>
  );
}
