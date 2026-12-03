import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardDescription, CardHeader, CardPanel, CardTitle } from '@/components/ui/card';
import type { Decision, HandoffView } from '../utils/handoff-view';
import { ClaimComparison } from './claim-comparison';
import { DecisionPanel } from './decision-panel';
import { StatusBadge } from './status-badge';
import { Terms } from './terms';

export function HandoffDetail({
  view,
  busy,
  locked,
  onDecision,
}: {
  view: HandoffView;
  busy: boolean;
  locked: boolean;
  onDecision: (decision: Decision) => void;
}) {
  if (view.kind === 'missing')
    return (
      <Alert variant="error">
        <TriangleAlert aria-hidden="true" />
        <AlertTitle>Version {view.version} is missing</AlertTitle>
        <AlertDescription>The handoff detail did not include its current version.</AlertDescription>
      </Alert>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-semibold text-2xl tracking-tight">{view.title}</h1>
          <p className="text-muted-foreground text-sm">{view.parties}</p>
        </div>
        <StatusBadge status={view.status} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {view.unreadable && (
            <Alert variant="warning">
              <TriangleAlert aria-hidden="true" />
              <AlertTitle>The claim details could not be read</AlertTitle>
              <AlertDescription>
                Review the full terms below before deciding. The platform still enforces the exact
                terms of each version.
              </AlertDescription>
            </Alert>
          )}
          {view.claim ? (
            <ClaimComparison view={view.claim} />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle render={<h2 />}>{view.terms.current.title}</CardTitle>
                </CardHeader>
                <CardPanel>
                  <Terms terms={view.terms.current.terms} />
                </CardPanel>
              </Card>
              {view.terms.proposed && (
                <Card>
                  <CardHeader>
                    <CardTitle render={<h2 />}>{view.terms.proposed.title}</CardTitle>
                    <CardDescription>{view.terms.proposed.proposedAt}</CardDescription>
                  </CardHeader>
                  <CardPanel className="space-y-4">
                    <figure className="space-y-1 rounded-lg border bg-muted p-3">
                      <figcaption className="font-medium text-muted-foreground text-xs">
                        Reason
                      </figcaption>
                      <blockquote className="text-sm">{view.terms.proposed.reason}</blockquote>
                    </figure>
                    <Terms terms={view.terms.proposed.terms} />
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
                {view.receipts.map((receipt) => (
                  <li key={receipt.key} className="space-y-0.5 border-s-2 ps-3">
                    <p>
                      <span className="font-medium capitalize">{receipt.action}</span>{' '}
                      <span className="text-muted-foreground">{receipt.meta}</span>
                    </p>
                    <p className="text-muted-foreground">{receipt.by}</p>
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
                {view.workflow.map((item) => (
                  <li key={item.key}>
                    <Link
                      className="text-primary underline-offset-4 hover:underline"
                      href={item.href}
                    >
                      {item.label}
                    </Link>{' '}
                    <span className="text-muted-foreground">{item.meta}</span>
                  </li>
                ))}
              </ol>
            </CardPanel>
          </Card>

          <Accordion className="rounded-xl border bg-card px-4" multiple>
            {view.fullTerms.length > 0 && (
              <AccordionItem value="terms">
                <AccordionTrigger>Full terms</AccordionTrigger>
                <AccordionPanel>
                  <div className="grid gap-6 md:grid-cols-2">
                    {view.fullTerms.map((terms, index) => (
                      <Terms key={index} terms={terms} />
                    ))}
                  </div>
                </AccordionPanel>
              </AccordionItem>
            )}
            <AccordionItem value="versions">
              <AccordionTrigger>Version history ({view.versions.length})</AccordionTrigger>
              <AccordionPanel>
                <ol className="space-y-2 text-sm">
                  {view.versions.map((item) => (
                    <li key={item.key}>
                      <span className="font-medium">{item.label}</span> · {item.detail}
                    </li>
                  ))}
                  {view.revisions.map((item) => (
                    <li key={item.key} className="text-muted-foreground">
                      {item.text}
                    </li>
                  ))}
                </ol>
              </AccordionPanel>
            </AccordionItem>
            <AccordionItem value="technical">
              <AccordionTrigger>Technical details</AccordionTrigger>
              <AccordionPanel>
                <dl className="space-y-3 break-all font-mono text-muted-foreground text-xs">
                  {view.technical.map((item) => (
                    <div key={item.label}>
                      <dt className="font-sans font-medium text-foreground">{item.label}</dt>
                      <dd>{item.value}</dd>
                    </div>
                  ))}
                </dl>
              </AccordionPanel>
            </AccordionItem>
          </Accordion>
        </div>

        <DecisionPanel
          decision={view.decision}
          busy={busy}
          locked={locked}
          onDecision={onDecision}
        />
      </div>
    </div>
  );
}
