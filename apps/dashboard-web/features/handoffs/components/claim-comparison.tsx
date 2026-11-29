import type { ClaimParameters } from '@porden/contracts/delivery-claims';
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
import {
  describeResolution,
  money,
  parcelClassLabel,
  refundChange,
  remedyLabel,
  resolutionAmount,
} from '../claim';

type ClaimVersion = { version: number; parameters: ClaimParameters };

function rows({ claim, resolution }: ClaimParameters) {
  return [
    { label: 'Remedy', value: remedyLabel(resolution) },
    { label: 'Refund amount', value: resolutionAmount(resolution) },
    { label: 'Order', value: claim.orderReference },
    { label: 'Parcel class', value: parcelClassLabel[claim.parcelClass] },
    { label: 'Declared value', value: money(claim.declaredValueMinor, claim.currency) },
    { label: 'Photo of damage', value: claim.photoProvided ? 'Provided' : 'Not provided' },
  ];
}

/** Plain-language view of a damaged-parcel claim, and of a counter-offer against it. */
export function ClaimComparison({
  before,
  after,
  reason,
}: {
  before: ClaimVersion;
  after?: ClaimVersion;
  reason?: string;
}) {
  const beforeRows = rows(before.parameters);
  if (!after)
    return (
      <Card>
        <CardHeader>
          <CardTitle render={<h2 />}>Damaged-parcel claim</CardTitle>
          <CardDescription>
            Order {before.parameters.claim.orderReference} · version {before.version}
          </CardDescription>
        </CardHeader>
        <CardPanel className="space-y-4">
          <p className="font-semibold text-xl">
            {describeResolution(before.parameters.resolution)}
          </p>
          <Table>
            <TableBody>
              {beforeRows.map((row) => (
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
  const afterRows = rows(after.parameters);
  const change = refundChange(before.parameters.resolution, after.parameters.resolution);
  return (
    <Card>
      <CardHeader>
        <CardTitle render={<h2 />}>Courier counter-offer</CardTitle>
        <CardDescription>
          Order {after.parameters.claim.orderReference} · version {before.version} → version{' '}
          {after.version}
        </CardDescription>
      </CardHeader>
      <CardPanel className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-lg text-muted-foreground line-through decoration-muted-foreground/60">
            <span className="sr-only">Was: </span>
            {describeResolution(before.parameters.resolution)}
          </p>
          <ArrowRight aria-hidden="true" className="size-5 text-muted-foreground" />
          <p className="font-semibold text-xl">
            <span className="sr-only">Proposed: </span>
            {describeResolution(after.parameters.resolution)}
          </p>
          {change && <Badge variant="warning">{change}</Badge>}
        </div>
        {reason && (
          <figure className="space-y-1.5 rounded-lg border bg-muted p-4">
            <figcaption className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
              Courier&apos;s reason
            </figcaption>
            <blockquote className="text-sm">{reason}</blockquote>
          </figure>
        )}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Detail</TableHead>
              <TableHead>Version {before.version}</TableHead>
              <TableHead>Version {after.version} (proposed)</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {afterRows.map((row, index) => {
              const previous = beforeRows[index].value;
              const changed = previous !== row.value;
              return (
                <TableRow key={row.label}>
                  <TableHead scope="row">
                    <span className="inline-flex items-center gap-2">
                      {row.label}
                      {changed && <Badge variant="info">Changed</Badge>}
                    </span>
                  </TableHead>
                  <TableCell
                    className={
                      changed ? 'text-muted-foreground line-through' : 'text-muted-foreground'
                    }
                  >
                    {previous}
                  </TableCell>
                  <TableCell className={changed ? 'font-semibold' : 'text-muted-foreground'}>
                    {row.value}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </CardPanel>
    </Card>
  );
}
