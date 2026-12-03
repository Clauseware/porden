import type { ReactNode } from 'react';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { RootProvider } from 'fumadocs-ui/provider/next';
import { Logo } from '@/components/brand/logo';
import { source } from '@/lib/source';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <RootProvider search={{ enabled: false }} theme={{ enabled: false }}>
      <DocsLayout
        nav={{ title: <Logo />, url: '/' }}
        searchToggle={{ enabled: false }}
        themeSwitch={{ enabled: false }}
        tree={source.getPageTree()}
      >
        {children}
      </DocsLayout>
    </RootProvider>
  );
}
