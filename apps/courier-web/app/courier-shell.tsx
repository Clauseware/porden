import Link from 'next/link';
import type { ReactNode } from 'react';

export function CourierShell({ children }: { children: ReactNode }) {
  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="wordmark" href="/">
            Redwharf Couriers
          </Link>
        </div>
      </header>
      <div className="app-body">{children}</div>
      <footer className="app-footer">
        <span>Redwharf Couriers</span>
        <span>
          Recorded by <a href="https://porden.vercel.app">Porden</a>
        </span>
      </footer>
    </div>
  );
}
