import type { ReactNode } from 'react';
import { Literata, Schibsted_Grotesk } from 'next/font/google';
import '../../wren.css';
import KeyDialog from '../../key-dialog';
import '../../claims.css';
import './globals.css';

const sans = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font' });
const display = Literata({ subsets: ['latin'], variable: '--font-display' });

export const metadata = {
  title: 'Wren & Ash',
  description: 'A small homeware shop. Report a damaged parcel and follow the claim.',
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
