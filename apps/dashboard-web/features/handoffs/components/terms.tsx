import type { ReactNode } from 'react';
import type { TaskTerms } from '@porden/contracts';
import { claimParametersPrefix } from '../claim';

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <section className="space-y-1.5">
      <h4 className="font-medium text-sm">{title}</h4>
      <ul className="list-disc space-y-1 ps-5 text-muted-foreground text-sm">
        {items.map((value, index) => (
          <li key={index}>{value}</li>
        ))}
      </ul>
    </section>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <p className="text-sm">
      <span className="font-medium">{label}:</span>{' '}
      <span className="text-muted-foreground">{children}</span>
    </p>
  );
}

export function Terms({ terms }: { terms: TaskTerms }) {
  // The canonical claim line is machine data; the claim comparison presents it instead.
  const constraints = terms.constraints.filter((item) => !item.startsWith(claimParametersPrefix));
  return (
    <div className="space-y-4">
      <h3 className="font-semibold">{terms.goal}</h3>
      {terms.budget && (
        <Line label="Budget">
          {terms.budget.currency} {(terms.budget.amountMinor / 100).toFixed(2)}
        </Line>
      )}
      {constraints.length ? (
        <List title="Constraints" items={constraints} />
      ) : (
        <Line label="Constraints">No additional constraints.</Line>
      )}
      <List title="Acceptance criteria" items={terms.acceptanceCriteria} />
      {terms.completedWork?.length ? (
        <List title="Completed work" items={terms.completedWork} />
      ) : null}
      {terms.remainingWork?.length ? (
        <List title="Remaining work" items={terms.remainingWork} />
      ) : null}
      {terms.openQuestions?.length ? (
        <List title="Open questions" items={terms.openQuestions} />
      ) : null}
      {terms.nextStep && <Line label="Next step">{terms.nextStep}</Line>}
      <section className="space-y-2">
        <h4 className="font-medium text-sm">Provided evidence</h4>
        <p className="text-muted-foreground text-xs">
          References supplied by the sender. Porden does not verify their truth.
        </p>
        {terms.evidence?.length ? (
          terms.evidence.map((reference, index) => {
            const claim = 'claim' in reference ? reference.claim : undefined;
            const source = 'source' in reference ? reference.source : undefined;
            const sourceUrl =
              source?.url ?? ('sourceUrl' in reference ? reference.sourceUrl : undefined);
            const locator =
              source?.locator ?? ('locator' in reference ? reference.locator : undefined);
            const excerpt =
              source?.excerpt ?? ('excerpt' in reference ? reference.excerpt : undefined);
            return (
              <article className="space-y-1 rounded-lg border p-3 text-sm" key={index}>
                {claim && <p className="font-medium">{claim}</p>}
                {sourceUrl && (
                  <a
                    className="break-all text-primary underline-offset-4 hover:underline"
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open source: {sourceUrl}
                  </a>
                )}
                {locator && <p className="text-muted-foreground">Location: {locator}</p>}
                {excerpt && (
                  <blockquote className="border-s-2 ps-3 text-muted-foreground">
                    {excerpt}
                  </blockquote>
                )}
              </article>
            );
          })
        ) : (
          <p className="text-muted-foreground text-sm">No evidence references supplied.</p>
        )}
      </section>
    </div>
  );
}
