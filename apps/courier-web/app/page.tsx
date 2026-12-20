import CourierHome from './courier-home';
import { CourierShell } from './courier-shell';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ receiptId?: string }>;
}) {
  const { receiptId } = await searchParams;
  return (
    <CourierShell>
      <CourierHome receiptId={receiptId} />
    </CourierShell>
  );
}
