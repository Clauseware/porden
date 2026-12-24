import type { Metadata } from 'next';
import Link from 'next/link';
import { LogoMark } from '@/components/brand/logo';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Page not found | Porden' };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-5 text-center">
      <LogoMark className="size-10" />
      <h1 className="font-heading text-4xl font-medium tracking-[-0.04em]">Page not found.</h1>
      <p className="max-w-sm text-pretty text-muted-foreground">
        There is no page at this address. Either the page moved or the link is wrong.
      </p>
      <Button className="rounded-full" render={<Link href="/" />}>
        Go to the home page
      </Button>
    </main>
  );
}
