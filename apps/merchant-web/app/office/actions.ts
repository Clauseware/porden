'use server';

import { decideClaim } from '../../lib/approver';

export async function decideOfficeClaim(input: {
  handoffId: string;
  version: number;
  revisionId?: string;
  decision: 'approved' | 'rejected';
}) {
  return decideClaim(input);
}
