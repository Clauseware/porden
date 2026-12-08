import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import type { ClaimComparisonView } from '../utils/claim-rows';

/** Plain-language view of a damaged-parcel claim, and of a counter-offer against it. */
export function ClaimComparison({ view }: { view: ClaimComparisonView }) {
  if (view.kind === 'single')
    return (
      <Card>
        <CardHeader>
          <CardTitle render={<h2 />}>Damaged-parcel claim</CardTitle>
          <CardDescription>{view.description}</CardDescription>
        </CardHeader>
        <CardPanel className="space-y-4">
          <p className="font-semibold text-xl">{view.resolution}</p>
          <Table>
            <TableBody>
              {view.rows.map((row) => (
                <TableRow key={row.label}>
                  <TableHead scope="row">{row.label}</TableHead>
                  <TableCell>{row.value}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardPanel>
      </Card>
    );
  return (
    <Card>
      <CardHeader>
        <CardTitle render={<h2 />}>Courier counter-offer</CardTitle>
        <CardDescription>{view.description}</CardDescription>
      </CardHeader>
      <CardPanel className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-lg text-muted-foreground line-through decoration-muted-foreground/60">
            <span className="sr-only">Was: </span>
            {view.before}
          </p>
          <ArrowRight aria-hidden="true" className="size-5 text-muted-foreground" />
          <p className="font-semibold text-xl">
            <span className="sr-only">Proposed: </span>
            {view.after}
          </p>
          {view.change && <Badge variant="warning">{view.change}</Badge>}
        </div>
        {view.reason && (
          <figure className="space-y-1.5 rounded-lg border bg-muted p-4">
            <figcaption className="font-medium text-muted-foreground text-xs">
              Courier&apos;s reason
            </figcaption>
            <blockquote className="text-sm">{view.reason}</blockquote>
          </figure>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Detail</TableHead>
              <TableHead>Version {view.beforeVersion}</TableHead>
              <TableHead>Version {view.afterVersion} (proposed)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {view.rows.map((row) => (
              <TableRow key={row.label}>
                <TableHead scope="row">
                  <span className="inline-flex items-center gap-2">
                    {row.label}
                    {row.changed && <Badge variant="info">Changed</Badge>}
                  </span>
                </TableHead>
                <TableCell className={cn('text-muted-foreground', row.changed && 'line-through')}>
                  {row.before}
                </TableCell>
                <TableCell className={row.changed ? 'font-semibold' : 'text-muted-foreground'}>
                  {row.after}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardPanel>
    </Card>
  );
}
