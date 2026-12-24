import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Bricolage_Grotesque, Geist_Mono, Inter } from 'next/font/google';
import { brandColors } from '@/lib/brand-colors';
import { site, socialImage } from '@/lib/site';
import { cn } from '@/lib/utils';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
/** Headlines use a display face with more character than Inter. */
const heading = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-heading' });
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono' });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  applicationName: site.name,
  title: site.title,
  description: site.description,
  openGraph: {
    type: 'website',
    siteName: site.name,
    locale: 'en',
    title: site.title,
    description: site.description,
    images: [socialImage],
  },
  twitter: {
    card: 'summary_large_image',
    title: site.title,
    description: site.description,
    images: [socialImage],
  },
};

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: brandColors().nearBlack,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html className={cn('dark', inter.variable, heading.variable, geistMono.variable)} lang="en">
      <body>
        <div className="isolate">{children}</div>
      </body>
    </html>
  );
}
