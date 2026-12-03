import type { ReactNode } from 'react';
import type { TermsView } from '../utils/terms-view';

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

export function Terms({ terms }: { terms: TermsView }) {
  return (
    <div className="space-y-4">
      <h3 className="font-semibold">{terms.goal}</h3>
      {terms.budget && <Line label="Budget">{terms.budget}</Line>}
      {terms.constraints.length > 0 ? (
        <List title="Constraints" items={terms.constraints} />
      ) : (
        <Line label="Constraints">No additional constraints.</Line>
      )}
      <List title="Acceptance criteria" items={terms.acceptanceCriteria} />
      {terms.completedWork.length > 0 && (
        <List title="Completed work" items={terms.completedWork} />
      )}
      {terms.remainingWork.length > 0 && (
        <List title="Remaining work" items={terms.remainingWork} />
      )}
      {terms.openQuestions.length > 0 && (
        <List title="Open questions" items={terms.openQuestions} />
      )}
      {terms.nextStep && <Line label="Next step">{terms.nextStep}</Line>}
      <section className="space-y-2">
        <h4 className="font-medium text-sm">Provided evidence</h4>
        <p className="text-muted-foreground text-xs">
          References supplied by the sender. Porden does not verify their truth.
        </p>
        {terms.evidence.length > 0 ? (
          terms.evidence.map((reference, index) => (
            <article className="space-y-1 rounded-lg border p-3 text-sm wrap-anywhere" key={index}>
              {reference.claim && <p className="font-medium">{reference.claim}</p>}
              {reference.sourceUrl && (
                <a
                  className="break-all text-primary underline-offset-4 hover:underline"
                  href={reference.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Open source: {reference.sourceUrl}
                </a>
              )}
              {reference.locator && (
                <p className="text-muted-foreground">Location: {reference.locator}</p>
              )}
              {reference.excerpt && (
                <blockquote className="border-s-2 ps-3 text-muted-foreground">
                  {reference.excerpt}
                </blockquote>
              )}
            </article>
          ))
        ) : (
          <p className="text-muted-foreground text-sm">No evidence references supplied.</p>
        )}
      </section>
    </div>
  );
}
