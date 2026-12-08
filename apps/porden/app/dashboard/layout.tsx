import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = { title: 'Porden handoffs' };

/** The dashboard fills the window, so its navbar and lists pin to the edges. */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh flex-col">{children}</div>;
}
