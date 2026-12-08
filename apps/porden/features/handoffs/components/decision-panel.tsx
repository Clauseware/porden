'use client';
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardPanel,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useReview } from '../hooks/use-review';
import type { Decision, HandoffView } from '../utils/handoff-view';

type DecisionView = Extract<HandoffView, { kind: 'ready' }>['decision'];

export function DecisionPanel({
  decision,
  busy,
  locked,
  onDecision,
}: {
  decision: DecisionView;
  busy: boolean;
  /** A write is running or has an unknown outcome; no new decision until it settles. */
  locked: boolean;
  onDecision: (decision: Decision) => void;
}) {
  const review = useReview(decision.reviewKey, locked);
  return (
    <aside className="space-y-4 lg:sticky lg:top-17" aria-label="Decision">
      <Card>
        <CardHeader>
          <CardTitle render={<h2 />}>{decision.title}</CardTitle>
          <CardDescription>{decision.explanation}</CardDescription>
        </CardHeader>
        <CardPanel>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Status:</dt>
            <dd>{decision.status}</dd>
            <dt className="text-muted-foreground">Current version</dt>
            <dd>{decision.currentVersion}</dd>
            <dt className="text-muted-foreground">Approved version</dt>
            <dd>{decision.approvedVersion}</dd>
            <dt className="text-muted-foreground">Accepted version</dt>
            <dd>{decision.acceptedVersion}</dd>
          </dl>
        </CardPanel>
        {decision.needsDecision && (
          <CardFooter className="flex-col items-stretch gap-3">
            <Label className="items-start font-normal">
              <Checkbox checked={review.checked} onCheckedChange={review.setChecked} />
              <span>{decision.reviewLabel}</span>
            </Label>
            <Button
              disabled={!review.canSubmit}
              loading={busy}
              onClick={() => onDecision('approve')}
            >
              {decision.approveLabel}
            </Button>
            <Button
              variant="destructive-outline"
              disabled={!review.canSubmit}
              onClick={() => onDecision('reject')}
            >
              {decision.rejectLabel}
            </Button>
            {decision.rejectHint && (
              <p className="text-muted-foreground text-xs">{decision.rejectHint}</p>
            )}
          </CardFooter>
        )}
      </Card>
      {decision.canCancel && (
        <AlertDialog>
          <AlertDialogTrigger
            disabled={locked}
            render={<Button variant="ghost" className="w-full" />}
          >
            Cancel handoff
          </AlertDialogTrigger>
          <AlertDialogPopup>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this handoff?</AlertDialogTitle>
              <AlertDialogDescription>
                Further execution authorization is blocked. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogClose render={<Button variant="ghost" />}>Keep it</AlertDialogClose>
              <AlertDialogClose
                render={<Button variant="destructive" />}
                onClick={() => onDecision('cancel')}
              >
                Cancel handoff
              </AlertDialogClose>
            </AlertDialogFooter>
          </AlertDialogPopup>
        </AlertDialog>
      )}
    </aside>
  );
}
