'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { HandoffDetail as Detail } from '@porden/contracts';
import { TriangleAlert } from 'lucide-react';
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { ClaimComparison } from './claim-comparison';
import { readClaim } from '../claim';
import { StatusBadge } from './status-badge';
import { Terms } from './terms';

export type Decision = 'approve' | 'reject' | 'cancel';

function time(value: string) {
  return new Date(value).toLocaleString();
}

export function HandoffDetail({
  detail,
  history,
  canDecide,
  canCancel,
  busy,
  blocked,
  onDecision,
}: {
  detail: Detail;
  history: Detail[];
  /** The signed-in approver belongs to the sender and may decide the pending terms. */
  canDecide: boolean;
  canCancel: boolean;
  busy: boolean;
  /** An earlier write has an unknown outcome; no new decision until it is reconciled. */
  blocked: boolean;
  onDecision: (decision: Decision) => void;
}) {
  const [reviewed, setReviewed] = useState('');
  const revision = detail.revisions.find((item) => item.id === detail.pendingRevisionId);
  const current = detail.versions.find((item) => item.version === detail.currentVersion);
  const proposed = detail.versions.find((item) => item.version === revision?.proposedVersion);
  if (!current)
    return (
      <Alert variant="error">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>Version {detail.currentVersion} is missing</AlertTitle>
        <AlertDescription>The handoff detail did not include its current version.</AlertDescription>
      </Alert>
    );
  const decisionVersion = revision?.proposedVersion ?? detail.currentVersion;
  const reviewKey = `${detail.id}:${decisionVersion}:${revision?.id ?? 'original'}`;
  const needsDecision = canDecide && (detail.status === 'draft' || Boolean(revision));
  const disabled = busy || blocked || reviewed !== reviewKey;

  const currentClaim = readClaim(current.terms);
  const proposedClaim = proposed ? readClaim(proposed.terms) : undefined;
  const isClaim = currentClaim.kind === 'claim';
  const unreadable = currentClaim.kind === 'unreadable' || proposedClaim?.kind === 'unreadable';
  const title =
    currentClaim.kind === 'claim'
      ? `Claim for order ${currentClaim.parameters.claim.orderReference}`
      : current.terms.goal;
  const explanation =
    detail.status === 'awaiting_approval'
      ? 'Execution is blocked until you approve or reject the proposed version.'
      : detail.status === 'draft'
        ? 'Nothing is sent to the receiver until the original terms are approved.'
        : detail.status === 'accepted'
          ? 'The accepted current version is authorized at the Porden API boundary.'
          : 'This handoff is not currently eligible for execution.';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-semibold text-2xl tracking-tight">{title}</h1>
          <p className="text-muted-foreground text-sm">
            {detail.senderName} → {detail.receiverName}
          </p>
        </div>
        <StatusBadge status={detail.status} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {unreadable && (
            <Alert variant="warning">
              <TriangleAlert aria-hidden="true" />
              <AlertTitle>The claim details could not be read</AlertTitle>
              <AlertDescription>
                Review the full terms below before deciding. The platform still enforces the exact
                terms of each version.
              </AlertDescription>
            </Alert>
          )}
          {currentClaim.kind === 'claim' && !unreadable ? (
            <ClaimComparison
              before={{ version: current.version, parameters: currentClaim.parameters }}
              after={
                proposed && proposedClaim?.kind === 'claim'
                  ? { version: proposed.version, parameters: proposedClaim.parameters }
                  : undefined
              }
              reason={revision?.reason}
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle render={<h2 />}>
                    {proposed ? 'Previously authorized terms' : 'Current terms'} · version{' '}
                    {current.version}
                  </CardTitle>
                </CardHeader>
                <CardPanel>
                  <Terms terms={current.terms} />
                </CardPanel>
              </Card>
              {proposed && revision && (
                <Card>
                  <CardHeader>
                    <CardTitle render={<h2 />}>
                      Proposed terms · version {proposed.version}
                    </CardTitle>
                    <CardDescription>Proposed {time(revision.createdAt)}</CardDescription>
                  </CardHeader>
                  <CardPanel className="space-y-4">
                    <figure className="space-y-1 rounded-lg border bg-muted p-3">
                      <figcaption className="font-medium text-muted-foreground text-xs uppercase tracking-wide">
                        Reason
                      </figcaption>
                      <blockquote className="text-sm">{revision.reason}</blockquote>
                    </figure>
                    <Terms terms={proposed.terms} />
                  </CardPanel>
                </Card>
              )}
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle render={<h2 />}>Receipts and audit history</CardTitle>
              <CardDescription>
                Every decision is recorded as a signed platform receipt.
              </CardDescription>
            </CardHeader>
            <CardPanel>
              <ol className="space-y-3 text-sm">
                {detail.receipts.map((receipt) => (
                  <li key={receipt.receiptId} className="space-y-0.5 border-s-2 ps-3">
                    <p>
                      <span className="font-medium capitalize">
                        {receipt.action.replaceAll('_', ' ')}
                      </span>{' '}
                      <span className="text-muted-foreground">
                        · version {receipt.version} · {time(receipt.occurredAt)}
                      </span>
                    </p>
                    <p className="text-muted-foreground">
                      By {receipt.principalKind}
                      {receipt.note ? ` · ${receipt.note}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            </CardPanel>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle render={<h2 />}>Linked workflow</CardTitle>
              <CardDescription>Handoffs that belong to the same piece of work.</CardDescription>
            </CardHeader>
            <CardPanel>
              <ol className="space-y-2 text-sm">
                {history.map((item) => (
                  <li key={item.id}>
                    <Link
                      className="text-primary underline-offset-4 hover:underline"
                      href={`/handoffs/${item.id}`}
                    >
                      {item.senderName} → {item.receiverName}: {item.goal}
                    </Link>{' '}
                    <span className="text-muted-foreground">
                      · {item.status.replaceAll('_', ' ')} · {time(item.createdAt)}
                    </span>
                  </li>
                ))}
              </ol>
            </CardPanel>
          </Card>

          <Accordion className="rounded-xl border bg-card px-4" multiple>
            {isClaim && (
              <AccordionItem value="terms">
                <AccordionTrigger>Full terms</AccordionTrigger>
                <AccordionPanel>
                  <div className="grid gap-6 md:grid-cols-2">
                    <Terms terms={current.terms} />
                    {proposed && <Terms terms={proposed.terms} />}
                  </div>
                </AccordionPanel>
              </AccordionItem>
            )}
            <AccordionItem value="versions">
              <AccordionTrigger>Version history ({detail.versions.length})</AccordionTrigger>
              <AccordionPanel>
                <ol className="space-y-2 text-sm">
                  {detail.versions.map((item) => {
                    const claim = readClaim(item.terms);
                    return (
                      <li key={item.version}>
                        <span className="font-medium">Version {item.version}</span> ·{' '}
                        {time(item.createdAt)}
                        {claim.kind === 'claim' && (
                          <span className="text-muted-foreground">
                            {' '}
                            · {claim.parameters.resolution.remedy.replaceAll('_', ' ')}
                          </span>
                        )}
                      </li>
                    );
                  })}
                  {detail.revisions.map((item) => (
                    <li key={item.id} className="text-muted-foreground">
                      Revision to version {item.proposedVersion}: {item.status}
                      {item.decidedAt ? ` · decided ${time(item.decidedAt)}` : ''}
                    </li>
                  ))}
                </ol>
              </AccordionPanel>
            </AccordionItem>
            <AccordionItem value="technical">
              <AccordionTrigger>Technical details</AccordionTrigger>
              <AccordionPanel>
                <dl className="space-y-3 break-all font-mono text-muted-foreground text-xs">
                  <div>
                    <dt className="font-sans font-medium text-foreground">Handoff</dt>
                    <dd>{detail.id}</dd>
                  </div>
                  <div>
                    <dt className="font-sans font-medium text-foreground">Workflow</dt>
                    <dd>{detail.workflowId}</dd>
                  </div>
                  {detail.versions.map((item) => (
                    <div key={item.version}>
                      <dt className="font-sans font-medium text-foreground">
                        Version {item.version} terms digest
                      </dt>
                      <dd>{item.termsSha256}</dd>
                    </div>
                  ))}
                  {detail.receipts.map((receipt) => (
                    <div key={receipt.receiptId}>
                      <dt className="font-sans font-medium text-foreground">
                        Signed receipt {receipt.receiptId} ({receipt.action.replaceAll('_', ' ')},
                        principal {receipt.principalId})
                      </dt>
                      <dd>{receipt.signedReceipt}</dd>
                    </div>
                  ))}
                </dl>
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6" aria-label="Decision">
          <Card>
            <CardHeader>
              <CardTitle render={<h2 />}>{needsDecision ? 'Your decision' : 'Status'}</CardTitle>
              <CardDescription>{explanation}</CardDescription>
            </CardHeader>
            <CardPanel>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">Current version</dt>
                <dd>{detail.currentVersion}</dd>
                <dt className="text-muted-foreground">Approved version</dt>
                <dd>{detail.approvedVersion ?? 'None'}</dd>
                <dt className="text-muted-foreground">Accepted version</dt>
                <dd>{detail.acceptedVersion ?? 'None'}</dd>
              </dl>
            </CardPanel>
            {needsDecision && (
              <CardFooter className="flex-col items-stretch gap-3">
                <Label className="items-start font-normal">
                  <Checkbox
                    checked={reviewed === reviewKey}
                    onCheckedChange={(checked) => setReviewed(checked ? reviewKey : '')}
                  />
                  <span>
                    I reviewed version {decisionVersion}
                    {isClaim
                      ? ', its resolution and the claim details.'
                      : ', its constraints, acceptance criteria and evidence.'}
                  </span>
                </Label>
                <Button disabled={disabled} loading={busy} onClick={() => onDecision('approve')}>
                  Approve version {decisionVersion}
                </Button>
                <Button
                  variant="destructive-outline"
                  disabled={disabled}
                  onClick={() => onDecision('reject')}
                >
                  {revision ? 'Reject revision' : 'Decline original request'}
                </Button>
                {revision && (
                  <p className="text-muted-foreground text-xs">
                    Rejecting keeps version {detail.currentVersion} as the authorized terms.
                  </p>
                )}
              </CardFooter>
            )}
          </Card>
          {canCancel && (
            <AlertDialog>
              <AlertDialogTrigger
                disabled={busy || blocked}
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
      </div>
    </div>
  );
}
