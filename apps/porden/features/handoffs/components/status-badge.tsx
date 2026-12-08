import type { HandoffDetail } from '@porden/contracts';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Status = HandoffDetail['status'];

const copy: Record<Status, { label: string; dot: string }> = {
  draft: { label: 'Needs approval', dot: 'bg-warning' },
  approved: { label: 'Waiting for the receiver', dot: 'bg-info' },
  awaiting_approval: { label: 'Counter-offer needs approval', dot: 'bg-warning' },
  accepted: { label: 'Accepted, ready to execute', dot: 'bg-success' },
  completed: { label: 'Completed', dot: 'bg-success' },
  rejected: { label: 'Rejected', dot: 'bg-destructive' },
  cancelled: { label: 'Cancelled', dot: 'bg-muted-foreground/64' },
  failed: { label: 'Failed', dot: 'bg-destructive' },
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <Badge variant="outline">
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', copy[status].dot)} />
      {copy[status].label}
    </Badge>
  );
}
