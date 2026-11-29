import type { ReactNode } from 'react';
import { Geist_Mono, Inter } from 'next/font/google';
import { cn } from '@/lib/utils';
import '../../brand.css';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata = { title: 'Porden handoffs' };
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={cn('dark', inter.variable, geistMono.variable)}>
      <body>
        <div className="isolate mx-auto flex min-h-dvh max-w-6xl flex-col px-4 py-6 sm:px-6">
          {children}
        </div>
      </body>
    </html>
  );
}
