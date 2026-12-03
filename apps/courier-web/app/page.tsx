import SignIn from './sign-in';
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
        <h1>
          A clear next step.
          <br />
          An accountable receipt.
        </h1>
        <p>
          Approve a delivery case on the courier’s own site. Your receipt records acceptance for
          investigation.
        </p>
      </section>
      <SignIn receiptId={receiptId} />
    </>
  );
}
