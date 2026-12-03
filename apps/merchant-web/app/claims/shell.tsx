import Link from 'next/link';
import type { ReactNode } from 'react';
import PordenSymbol from '../../../logo';
import '../../../claims.css';

// The merchant top bar, as on the other merchant pages.
export function Shell({ crumb, children }: { crumb: string; children: ReactNode }) {
  return (
    <>
      <header className="topbar claims-topbar">
        <Link className="wordmark" href="/">
          <PordenSymbol />
          porden<span> / merchant / {crumb}</span>
        </Link>
        <nav className="claims-nav" aria-label="Claims">
          <Link href="/claims">Your claims</Link>
          <Link href="/claims/new">File a claim</Link>
        </nav>
      </header>
      {children}
    </>
  );
}
