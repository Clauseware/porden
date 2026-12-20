'use client';

import Link from 'next/link';
import { ArrowRightIcon, CheckIcon, CopyIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Reveal } from '@/components/reveal';
import { Button } from '@/components/ui/button';
import { installCommand, repositoryUrl } from '../content';

/** The product start: install the SDK, then open the docs or the source. */
export function Start() {
  const [copied, setCopied] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (copied === 'idle') return;
    const timer = window.setTimeout(() => setCopied('idle'), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <Reveal id="start">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-28 sm:px-6 lg:py-36">
        <div className="flex max-w-3xl flex-col gap-5">
          <h2 className="sx-rise font-heading text-4xl leading-[1.02] font-medium tracking-[-0.045em] text-balance sm:text-5xl">
            Use Porden from your own server.
          </h2>
          <p
            className="sx-rise max-w-xl text-lg text-pretty text-muted-foreground"
            style={{ '--d': '120ms' } as React.CSSProperties}
          >
            Teams use Porden when agents in two organizations agree on terms. Install the SDK. Keep
            the token on your server. Your API and your database stay in your control.
          </p>
        </div>
        <div
          className="sx-rise flex flex-col gap-6"
          style={{ '--d': '160ms' } as React.CSSProperties}
        >
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <code className="font-mono text-sm text-foreground">{installCommand}</code>
            <Button
              className="rounded-full"
              onClick={() => {
                navigator.clipboard
                  .writeText(installCommand)
                  .then(() => setCopied('copied'))
                  .catch(() => setCopied('failed'));
              }}
              size="sm"
              variant="ghost"
            >
              {copied === 'copied' ? (
                <CheckIcon aria-hidden="true" />
              ) : (
                <CopyIcon aria-hidden="true" />
              )}
              {copied === 'copied' ? 'Copied' : copied === 'failed' ? 'Copy failed' : 'Copy'}
            </Button>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button className="rounded-full" render={<Link href="/docs" />} size="lg">
              Read the docs
              <ArrowRightIcon
                aria-hidden="true"
                className="transition-transform in-[[data-slot=button]:hover]:translate-x-0.5"
              />
            </Button>
            <Button
              className="rounded-full"
              render={<a href={repositoryUrl} rel="noreferrer" target="_blank" />}
              size="lg"
              variant="outline"
            >
              View the source
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            <Link className="underline-offset-4 hover:underline" href="/docs/receipt-kit">
              Receipt verifier kit
            </Link>
            {' · '}
            <Link className="underline-offset-4 hover:underline" href="/docs/courier-partner">
              Courier partner kit
            </Link>
          </p>
        </div>
      </div>
    </Reveal>
  );
}
