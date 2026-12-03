/** Landing page copy and data. Sections import from here, so wording changes live in one place. */

import type { IlloName } from './components/illo';

/** Sections linked from the nav. */
export const navigation = [
  { href: '#how', label: 'How it works' },
  { href: '#guarantees', label: 'Guarantees' },
  { href: '#developers', label: 'Developers' },
  { href: '#faq', label: 'FAQ' },
];

export const repositoryUrl = 'https://github.com/Clauseware/porden';

/** Footer link groups. Every link goes somewhere real. */
export const footerColumns = [
  {
    title: 'Product',
    links: [
      { href: '#how', label: 'How it works' },
      { href: '#guarantees', label: 'Guarantees' },
      { href: '#developers', label: 'Developers' },
      { href: '#faq', label: 'FAQ' },
    ],
  },
  {
    title: 'SDK',
    links: [
      { href: '/docs', label: 'Introduction' },
      { href: '/docs/quickstart', label: 'Quickstart' },
      { href: '/docs/lifecycle', label: 'Handoff lifecycle' },
      { href: '/docs/receipts', label: 'Signed receipts' },
      { href: '/docs/uncertain-writes', label: 'Uncertain writes' },
      { href: '/docs/errors', label: 'Errors' },
    ],
  },
  {
    title: 'Open source',
    links: [
      { href: repositoryUrl, label: 'GitHub' },
      { href: `${repositoryUrl}/issues`, label: 'Issues' },
      { href: `${repositoryUrl}/blob/dev/CONTRIBUTING.md`, label: 'Contributing' },
      { href: `${repositoryUrl}/blob/dev/LICENSE`, label: 'License' },
    ],
  },
];

/** The band of words under the hero. */
export const marqueeWords = [
  'Approved',
  'Handed off',
  'Accepted',
  'Signed',
  'Verified',
  'Never resent',
  'One record',
  'Your data, your side',
];

/** The SDK example in the Developers section. */
export const sdkSnippet = `import { createHandoffClient, HandoffWriteUnknown } from '@porden/sdk';

const porden = createHandoffClient({
  baseUrl: 'https://porden.example/api/v1',
  token: process.env.PORDEN_TOKEN,
});

try {
  const { receipt } = await porden.createHandoff({
    receiverOrganizationId: partnerId,
    terms: {
      goal: 'Inspect the damaged parcel for order 1042',
      constraints: ['Do not contact the customer'],
      acceptanceCriteria: ['A written inspection report'],
    },
  });

  // Signed by Porden. Check it before you rely on it.
  await porden.verifyReceipt(receipt.signedReceipt);
} catch (error) {
  if (!(error instanceof HandoffWriteUnknown)) throw error;
  // Unknown outcome? Reconcile read-only. Never repeat the write.
  await porden.reconcileOperation(error.operationId);
}`;

/** What the developer stack is made of, shown under the Developers heading. */
export const developerStack = ['Node, Bun and browsers', 'No model key', 'Signed receipts'];

/** The FAQ, in order. The first one starts open. */
export const faqs = [
  {
    q: 'Does a receipt mean the work is done?',
    a: 'No. It proves the other organization accepted the handoff into its system, not that the work behind it is finished.',
  },
  {
    q: 'What if the other side says no?',
    a: 'Nothing is created there, and your side shows the refusal plainly. A refusal is never presented as a success.',
  },
  {
    q: 'Can a model change what was approved?',
    a: 'No. Extra or altered fields are caught before anything leaves, and the handoff stops there.',
  },
  {
    q: 'What happens when a response is lost?',
    a: 'The SDK reports the write as unknown and never sends it again. You ask Porden what it recorded, which is a read and safe to repeat.',
  },
  {
    q: 'Does the SDK need a model key?',
    a: 'No. The handoff client takes a Porden API token and never calls a language model. Keep the token on your server. In a browser the client uses the signed-in session instead.',
  },
  {
    q: 'Can I install the SDK today?',
    a: 'Not from npm yet. The package is built and tested, and the docs show how to use it, but it has not been published.',
  },
  {
    q: 'Is Porden ready for production?',
    a: 'Not yet. It is a working build for the Open Agentic Web Challenge. Public deployment and repeated live-model runs are still being verified.',
  },
];

/** The states a handoff moves through, shown in the hero's handoff record. */
export const handoffStages = [
  { label: 'Approved', detail: 'Three fields, by a person on your side' },
  { label: 'Handed off', detail: 'Through the Agentic Web runtime' },
  { label: 'Accepted', detail: 'Checked against their own rules' },
  { label: 'Receipt verified', detail: 'Signature checked on your side' },
];

/** The four steps of a handoff. `figure` picks the illustration on each card. */
export const steps = [
  {
    figure: 'approval',
    title: 'Approve',
    body: 'Someone approves exactly which details may leave. Everything else stays where it is.',
  },
  {
    figure: 'handoff-transfer',
    title: 'Hand off',
    body: 'Your agent delegates to theirs through the open Agentic Web runtime. No private relay.',
  },
  {
    figure: 'acceptance',
    title: 'Accept',
    body: 'The other organization checks the request against its own rules and confirms the write itself.',
  },
  {
    figure: 'receipts',
    title: 'Prove',
    body: 'A signed receipt comes back, and your side verifies it before anything is called done.',
  },
] as const satisfies readonly { figure: IlloName; title: string; body: string }[];

/**
 * The four promises in the Guarantees section, in the order their shapes morph.
 * `label` captions the drawing while that promise is active.
 */
export const guarantees = [
  {
    title: 'Only approved details travel',
    body: 'Approval is bound to the exact values and the recipient. Whatever was left out stops at the gate.',
    label: 'Approved',
  },
  {
    title: 'Never resent blindly',
    body: 'A lost response stays unknown. Porden checks the other side read-only and never sends the same work twice.',
    label: 'Unknown, checking',
  },
  {
    title: 'One request, one record',
    body: 'However many times a request arrives, the other side keeps exactly one record and one receipt.',
    label: 'One record',
  },
  {
    title: 'Each side keeps its own data',
    body: 'Separate APIs, databases and keys. Neither organization can reach into the other.',
    label: 'Two sides',
  },
];
