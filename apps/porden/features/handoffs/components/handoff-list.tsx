import Link from 'next/link';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Field, FieldLabel } from '@/components/ui/field';
import { Frame, FrameFooter } from '@/components/ui/frame';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import type { DashboardView } from '../hooks/use-dashboard';
import { directionFilterItems, statusFilterItems } from '../utils/handoff-rows';
import { StatusBadge } from './status-badge';

export function HandoffList({
  loading,
  filters,
  list,
}: {
  loading: boolean;
  filters: DashboardView['filters'];
  list: DashboardView['list'];
}) {
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <Field className="w-52">
          <FieldLabel>Status</FieldLabel>
          <Select
            items={statusFilterItems}
            value={filters.status}
            onValueChange={filters.setStatus}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {statusFilterItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </Field>
        <Field className="w-52">
          <FieldLabel>Direction</FieldLabel>
          <Select
            items={directionFilterItems}
            value={filters.direction}
            onValueChange={filters.setDirection}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectPopup>
              {directionFilterItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </Field>
      </div>
      {!list ? (
        loading && (
          <div role="status" className="space-y-2">
            <span className="sr-only">Loading handoffs…</span>
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        )
      ) : list.total === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyTitle>No handoffs match these filters.</EmptyTitle>
            <EmptyDescription>Change the status or direction to see more.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Frame className="w-full">
          <div className="overflow-x-auto">
            <Table variant="card" className="min-w-2xl table-fixed">
              <TableCaption className="sr-only">Handoffs visible to your organization</TableCaption>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Task</TableHead>
                  <TableHead className="w-52">Counterparty</TableHead>
                  <TableHead className="w-56">Status</TableHead>
                  <TableHead className="w-20">Version</TableHead>
                  <TableHead className="w-44">Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="truncate font-medium">
                      <Link
                        className="underline-offset-4 hover:text-primary hover:underline"
                        href={row.href}
                        title={row.goal}
                      >
                        {row.goal}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge className="font-normal" size="lg" variant="outline">
                        {row.sent ? (
                          <ArrowUpRight aria-hidden="true" />
                        ) : (
                          <ArrowDownLeft aria-hidden="true" />
                        )}
                        <span className="truncate">{row.counterparty}</span>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={row.status} />
                    </TableCell>
                    <TableCell className="font-mono text-muted-foreground tabular-nums">
                      {row.version}
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {row.updated}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <FrameFooter className="p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <p className="text-muted-foreground text-sm">Viewing</p>
                <Select items={list.ranges} value={list.page} onValueChange={list.setPage}>
                  <SelectTrigger aria-label="Result range" className="w-fit min-w-none" size="sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectPopup>
                    {list.ranges.map((range) => (
                      <SelectItem key={range.value} value={range.value}>
                        {range.label}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
                <p className="text-muted-foreground text-sm">
                  of <strong className="font-medium text-foreground">{list.total}</strong> results
                </p>
              </div>
              <Pagination className="mx-0 w-auto justify-end">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      aria-label="Previous page"
                      className="sm:*:[svg]:hidden"
                      render={
                        <Button
                          disabled={!list.canPrevious}
                          onClick={list.previous}
                          size="sm"
                          variant="outline"
                        />
                      }
                    />
                  </PaginationItem>
                  <PaginationItem>
                    <PaginationNext
                      aria-label="Next page"
                      className="sm:*:[svg]:hidden"
                      render={
                        <Button
                          disabled={!list.canNext}
                          onClick={list.next}
                          size="sm"
                          variant="outline"
                        />
                      }
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          </FrameFooter>
        </Frame>
      )}
    </>
  );
}
