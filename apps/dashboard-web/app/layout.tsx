import type { ReactNode } from 'react';
import { Bricolage_Grotesque, Geist_Mono, Inter } from 'next/font/google';
import { cn } from '@/lib/utils';
import '../../brand.css';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
/** Headings and the wordmark use the landing site's display face. */
const heading = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-heading' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata = { title: 'Porden handoffs' };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn('dark', inter.variable, heading.variable, geistMono.variable)}>
      <body>
        <div className="isolate mx-auto flex min-h-dvh max-w-6xl flex-col px-4 py-6 sm:px-6">
          {children}
        </div>
      </body>
    </html>
  );
}
