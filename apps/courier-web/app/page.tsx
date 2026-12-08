import CourierHome from './courier-home';
import Link from 'next/link';
import PordenSymbol from '../../logo';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ receiptId?: string }>;
}) {
  const { receiptId } = await searchParams;
  return (
    <>
      <header className="topbar">
        <Link className="wordmark" href="/">
          <PordenSymbol />
          porden<span> / courier</span>
        </Link>
        <nav className="topnav" aria-label="Courier">
          <Link href="/claims">Claims inbox</Link>
          <Link href="/tasks">Company B task integration</Link>
        </nav>
      </header>
      <section className="intro">
        <h1>Approve a delivery case.</h1>
        <p>
          You approve the case on the courier’s own site. Your receipt records that the courier
          accepted the case for investigation.
        </p>
      </section>
      <CourierHome receiptId={receiptId} />
    </>
  );
}
