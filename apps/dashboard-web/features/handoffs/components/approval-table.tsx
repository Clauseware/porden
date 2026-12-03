import Link from 'next/link';
import { ArrowDown, ArrowUp, Inbox } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Frame } from '@/components/ui/frame';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { DashboardView } from '../hooks/use-dashboard';

type Inboxed = DashboardView['inbox'];

function SortHead({
  by,
  label,
  className,
  inbox,
}: {
  by: Inboxed['sort']['by'];
  label: string;
  className: string;
  inbox: Inboxed;
}) {
  const active = inbox.sort.by === by;
  const Arrow = inbox.sort.ascending ? ArrowUp : ArrowDown;
  return (
    <TableHead
      className={cn('text-end', className)}
      aria-sort={active ? (inbox.sort.ascending ? 'ascending' : 'descending') : undefined}
    >
      <button
        type="button"
        className="inline-flex cursor-pointer items-center gap-1 rounded-sm outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() => inbox.sortBy(by)}
      >
        {label}
        {active && <Arrow aria-hidden="true" className="size-3.5" />}
      </button>
    </TableHead>
  );
}

/** The approval inbox: one line per request. Each opens its handoff, where it is decided. */
export function ApprovalTable({ loading, inbox }: { loading: boolean; inbox: Inboxed }) {
  if (loading)
    return (
      <div role="status" className="space-y-2">
        <span className="sr-only">Loading approvals…</span>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  if (inbox.rows.length === 0)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Inbox aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>No pending approvals</EmptyTitle>
          <EmptyDescription>
            Counter-offers and new requests that need your decision appear here.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  return (
    <Frame className="w-full">
      <div className="overflow-x-auto">
        <Table variant="card" className="min-w-3xl table-fixed">
          <TableCaption className="sr-only">
            Requests your organization is authorized to decide
          </TableCaption>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Request</TableHead>
              <TableHead className="w-44">Current</TableHead>
              <TableHead className="w-48">Proposed</TableHead>
              <SortHead by="difference" label="Difference" className="w-32" inbox={inbox} />
              <SortHead by="waiting" label="Waiting" className="w-28" inbox={inbox} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {inbox.rows.map((row) => (
              <TableRow key={row.id} className="relative">
                <TableCell className="truncate font-medium">
                  <Link
                    href={row.href}
                    title={row.title}
                    className="block truncate py-1 outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
                  >
                    {row.title}
                  </Link>
                </TableCell>
                <TableCell className="truncate text-muted-foreground">{row.before}</TableCell>
                <TableCell className="truncate">{row.after}</TableCell>
                <TableCell className="text-end tabular-nums">
                  {row.difference ?? <span className="text-muted-foreground">None</span>}
                </TableCell>
                <TableCell
                  className={cn(
                    'text-end tabular-nums',
                    row.overdue ? 'text-warning-foreground' : 'text-muted-foreground',
                  )}
                >
                  {row.waiting}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Frame>
  );
}
