import type { TaskTerms } from '@porden/contracts';
import { claimParametersPrefix } from './claim';

export type EvidenceView = {
  claim?: string;
  sourceUrl?: string;
  locator?: string;
  excerpt?: string;
};

/** Evidence references come in two shapes; both are read into the same flat fields. */
function evidenceView(reference: NonNullable<TaskTerms['evidence']>[number]): EvidenceView {
  const source = 'source' in reference ? reference.source : undefined;
  return {
    claim: 'claim' in reference ? reference.claim : undefined,
    sourceUrl: source?.url ?? ('sourceUrl' in reference ? reference.sourceUrl : undefined),
    locator: source?.locator ?? ('locator' in reference ? reference.locator : undefined),
    excerpt: source?.excerpt ?? ('excerpt' in reference ? reference.excerpt : undefined),
  };
}

export type TermsView = ReturnType<typeof termsView>;

/** Everything the Terms component shows, already in display form. */
export function termsView(terms: TaskTerms) {
  return {
    goal: terms.goal,
    budget: terms.budget
      ? `${terms.budget.currency} ${(terms.budget.amountMinor / 100).toFixed(2)}`
      : undefined,
    // The canonical claim line is machine data; the claim comparison presents it instead.
    constraints: terms.constraints.filter((item) => !item.startsWith(claimParametersPrefix)),
    acceptanceCriteria: terms.acceptanceCriteria,
    completedWork: terms.completedWork ?? [],
    remainingWork: terms.remainingWork ?? [],
    openQuestions: terms.openQuestions ?? [],
    nextStep: terms.nextStep,
    evidence: (terms.evidence ?? []).map(evidenceView),
  };
}
