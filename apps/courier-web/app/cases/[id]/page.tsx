import type { Metadata } from 'next';
import { CourierShell } from '../../courier-shell';

export const metadata: Metadata = { title: 'Confirm a case | Redwharf Couriers' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <CourierShell>
      <section className="claims-page">
        <h1>Confirm this case</h1>
        <p>Open the confirmation window from the shop when you send the case.</p>
        <p className="hint">Claim {id}</p>
      </section>
    </CourierShell>
  );
}
