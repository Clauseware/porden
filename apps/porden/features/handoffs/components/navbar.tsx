'use client';
import Link from 'next/link';
import { LogOut } from 'lucide-react';
import { Logo, LogoMark } from '@/components/brand/logo';
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from '@/components/ui/menu';
import { cn } from '@/lib/utils';
import type { DashboardView } from '../hooks/use-dashboard';
import { useScrolled } from '../hooks/use-scrolled';

/** Identity on the first row; the sections on a second row that stays while the page scrolls. */
export function Navbar({
  account,
  sections,
  title,
  busy,
  onSignOut,
}: {
  account: NonNullable<DashboardView['account']>;
  sections: DashboardView['sections'];
  /** The handoff that is open, if any. */
  title?: string;
  busy: boolean;
  onSignOut: () => void;
}) {
  // The first row is 56px high; once it is gone the second row shows the mark instead.
  const scrolled = useScrolled(56);
  return (
    <>
      <header className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link href="/dashboard">
          <Logo />
        </Link>
        <span aria-hidden="true" className="h-5 w-px rotate-12 bg-foreground/25" />
        <span className="min-w-0 truncate text-sm">{account.organizationName}</span>
        <Menu>
          <MenuTrigger
            aria-label={`Account: ${account.name}, ${account.organizationName}`}
            className="ms-auto grid size-9 shrink-0 cursor-pointer place-items-center rounded-full outline-none transition-transform duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring active:scale-97"
          >
            <span className="grid size-7 place-items-center rounded-full bg-primary font-semibold text-primary-foreground text-xs">
              {account.initials}
            </span>
          </MenuTrigger>
          <MenuPopup
            align="end"
            sideOffset={8}
            className="w-60 transition-[scale,opacity] duration-150 ease-out data-ending-style:scale-97 data-starting-style:scale-97 data-ending-style:opacity-0 data-starting-style:opacity-0 motion-reduce:transition-none"
          >
            <div className="px-2 py-1.5 text-sm">
              <p className="break-words font-medium">{account.name}</p>
              <p className="break-words text-muted-foreground">
                <span className="capitalize">{account.role}</span> at {account.organizationName}
              </p>
            </div>
            <MenuSeparator />
            <MenuItem disabled={busy} onClick={onSignOut}>
              <LogOut aria-hidden="true" />
              Sign out
            </MenuItem>
          </MenuPopup>
        </Menu>
      </header>
      <nav
        aria-label="Dashboard"
        className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur-md"
      >
        <div className="relative mx-auto flex h-11 max-w-6xl items-stretch px-4 sm:px-6">
          <span
            aria-hidden="true"
            className={cn(
              'absolute inset-y-0 left-4 flex items-center transition-[translate,opacity] duration-200 ease-out motion-reduce:transition-none sm:left-6',
              !scrolled && '-translate-x-2 opacity-0',
            )}
          >
            <LogoMark className="size-5" />
          </span>
          <div
            className={cn(
              'me-9 flex min-w-0 gap-6 transition-[translate] duration-200 ease-out motion-reduce:transition-none',
              scrolled && 'translate-x-9',
            )}
          >
            {sections.map((section) => (
              <Link
                key={section.key}
                href={section.href}
                aria-current={section.current}
                className="relative flex shrink-0 items-center gap-2 text-muted-foreground text-sm transition-colors duration-150 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 hover:text-foreground aria-[current]:font-medium aria-[current]:text-foreground aria-[current]:after:bg-primary"
              >
                {section.label}
                {section.count > 0 && (
                  <span className="rounded-full bg-primary px-1.5 font-semibold text-primary-foreground text-xs leading-5 tabular-nums">
                    {section.count}
                  </span>
                )}
              </Link>
            ))}
            {title && (
              <span
                aria-hidden="true"
                className="my-3 flex min-w-0 items-center border-s ps-6 text-sm"
              >
                <span className="truncate">{title}</span>
              </span>
            )}
          </div>
        </div>
      </nav>
    </>
  );
}
