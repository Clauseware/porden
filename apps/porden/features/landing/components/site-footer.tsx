import Link from 'next/link';
import { ArrowUpRightIcon } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { Reveal } from '@/components/reveal';
import { Button } from '@/components/ui/button';
import { footerColumns, repositoryUrl } from '../content';

const linkClass =
  'inline-flex items-center gap-1 rounded-sm text-foreground/80 transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

function FooterLink({ href, label }: { href: string; label: string }) {
  if (href.startsWith('http'))
    return (
      <a className={linkClass} href={href} rel="noreferrer" target="_blank">
        {label}
        <ArrowUpRightIcon aria-hidden="true" className="size-3.5 opacity-60" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    );
  if (href.startsWith('#'))
    return (
      <a className={linkClass} href={href}>
        {label}
      </a>
    );
  return (
    <Link className={linkClass} href={href}>
      {label}
    </Link>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative overflow-hidden px-4 pt-10 sm:px-6">
      <div className="glass mx-auto w-full max-w-6xl rounded-[1.75rem]">
        <div className="grid gap-x-8 gap-y-12 p-8 sm:p-12 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div className="flex flex-col items-start gap-5">
            <Logo className="text-foreground" />
            <p className="max-w-xs text-pretty text-muted-foreground">
              Handoffs between AI agents at different companies, with a signed receipt for every
              one.
            </p>
            <Button
              className="rounded-full"
              render={<a href={repositoryUrl} rel="noreferrer" target="_blank" />}
              variant="secondary"
            >
              Star on GitHub
              <ArrowUpRightIcon aria-hidden="true" />
              <span className="sr-only">(opens in a new tab)</span>
            </Button>
          </div>
          {footerColumns.map((column) => (
            <nav aria-label={column.title} className="flex flex-col gap-4" key={column.title}>
              <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
                {column.title}
              </p>
              <ul className="flex flex-col gap-3 text-[15px]">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <FooterLink href={link.href} label={link.label} />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="flex flex-col gap-3 border-t border-border px-8 py-5 text-sm text-muted-foreground sm:px-12 md:flex-row md:items-center md:justify-between">
          <p className="flex items-start gap-2 text-pretty">
            <span
              aria-hidden="true"
              className="mt-1.5 size-2 shrink-0 rounded-full bg-[var(--thread-amber)]"
            />
            A working build for the Open Agentic Web Challenge. Not yet production ready.
          </p>
          <p>Open source under Apache-2.0.</p>
        </div>
      </div>
      {/* The wordmark closes the page. Its letters rise one after another, and the colour passes
          along them like a handoff. */}
      <Reveal>
        <p
          aria-hidden="true"
          className="wordmark -mb-[0.22em] pt-6 text-center font-heading text-[clamp(6rem,27vw,26rem)] leading-[0.85] font-bold tracking-[-0.06em] select-none"
        >
          {[...'porden'].map((letter, index) => (
            <span
              className="thread-text"
              key={index}
              style={{ '--i': index } as React.CSSProperties}
            >
              {letter}
            </span>
          ))}
        </p>
      </Reveal>
    </footer>
  );
}
