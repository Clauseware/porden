import Link from 'next/link';
import { Inbox } from 'lucide-react';
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import type { ApprovalCard } from '../utils/approval-summary';
import { StatusBadge } from './status-badge';

export function ApprovalInbox({ loading, cards }: { loading: boolean; cards: ApprovalCard[] }) {
  return (
    <>
      <p className="text-muted-foreground text-sm">
        Only requests your organization is authorized to decide appear here.
      </p>
      {loading ? (
        <div role="status" className="space-y-3">
          <span className="sr-only">Loading approvals…</span>
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : cards.length > 0 ? (
        <ul className="space-y-3">
          {cards.map((card) => (
            <li key={card.id}>
              <Card className="relative">
                <CardHeader>
                  <CardTitle render={<h2 />}>
                    <Link
                      className="underline-offset-4 after:absolute after:inset-0 hover:underline"
                      href={card.href}
                    >
                      {card.title}
                    </Link>
                  </CardTitle>
                  <CardDescription>{card.parties}</CardDescription>
                </CardHeader>
                <CardPanel className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-medium">{card.change}</p>
                  <StatusBadge status={card.status} />
                </CardPanel>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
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
      )}
    </>
  );
}
