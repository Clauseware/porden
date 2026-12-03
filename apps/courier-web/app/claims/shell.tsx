import Link from 'next/link';
import type { ReactNode } from 'react';
import PordenSymbol from '../../../logo';
import '../../../claims.css';

// The courier top bar, as on the other courier pages.
export function Shell({ crumb, children }: { crumb: string; children: ReactNode }) {
  return (
    <>
      <header className="topbar claims-topbar">
        <Link className="wordmark" href="/">
          <PordenSymbol />
          porden<span> / courier / {crumb}</span>
        </Link>
        <nav className="claims-nav" aria-label="Claims">
          <Link href="/claims">Claims inbox</Link>
        </nav>
      </header>
      {children}
    </>
  );
}
