import type { ReactNode } from 'react';
import { Barlow, Barlow_Condensed } from 'next/font/google';
import '../../redwharf.css';
import KeyDialog from '../../key-dialog';
import '../../claims.css';
import './globals.css';

const sans = Barlow({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font' });
const display = Barlow_Condensed({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-display',
});

export const metadata = {
  title: 'Redwharf Couriers',
  description: 'A regional parcel courier. Read the claims policy and review a damage claim.',
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <main>{children}</main>
        <KeyDialog />
      </body>
    </html>
  );
}
