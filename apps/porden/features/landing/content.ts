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
  'Never sent twice',
  'One record',
  'Your data stays yours',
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

  // Porden signed this receipt. Verify it before you trust it.
  await porden.verifyReceipt(receipt.signedReceipt);
} catch (error) {
  if (!(error instanceof HandoffWriteUnknown)) throw error;
  // The result is unknown. Do not send the write again.
  // Read what Porden recorded.
  await porden.reconcileOperation(error.operationId);
}`;

/** The FAQ, in order. The first one starts open. */
export const faqs = [
  {
    q: 'Does a receipt mean the work is done?',
    a: 'No. A receipt proves that the receiver accepted the handoff into its system. It does not prove that the work is finished.',
  },
  {
    q: 'What happens if the receiver refuses?',
    a: 'The receiver creates nothing. Your system shows the refusal. A refusal never shows as a success.',
  },
  {
    q: 'Can a model change what was approved?',
    a: 'No. Porden finds added fields and changed fields before the data leaves. Then the handoff stops.',
  },
  {
    q: 'What happens when the answer to a write is lost?',
    a: 'The SDK reports that the result is unknown. It does not send the write again. Ask Porden what it recorded. That request is a read, so it is safe to repeat.',
  },
  {
    q: 'Does the SDK need a model key?',
    a: 'No. The SDK uses a Porden API token and does not call a language model. Keep the token on your server. In a browser, the SDK uses the signed-in session.',
  },
  {
    q: 'Can I install the SDK today?',
    a: 'Not from npm yet. The package is built and tested, and the docs show how to use it, but it has not been published.',
  },
  {
    q: 'Is Porden ready for production?',
    a: 'Not yet. Porden is a working build for the Open Agentic Web Challenge. The public deployment and repeated runs with live models are not verified yet.',
  },
];

/** The four steps of a handoff. `figure` picks the illustration on each card. */
export const steps = [
  {
    figure: 'approval',
    title: 'Approve',
    body: 'A person approves the exact data that can leave. All other data stays in your system.',
  },
  {
    figure: 'handoff-transfer',
    title: 'Hand off',
    body: 'Your agent hands off the task to the receiver’s agent. It uses the open Agentic Web runtime, not a private relay.',
  },
  {
    figure: 'acceptance',
    title: 'Accept',
    body: 'The receiver checks the request against its own rules. The receiver confirms the write in its own system.',
  },
  {
    figure: 'receipts',
    title: 'Verify',
    body: 'You get a signed receipt. Your system verifies it before it reports the task as done.',
  },
] as const satisfies readonly { figure: IlloName; title: string; body: string }[];

/** The four promises in the Guarantees section. `figure` picks the drawing beside each one. */
export const guarantees = [
  {
    figure: 'locked-version',
    title: 'Only approved data leaves',
    body: 'An approval covers exact values and one receiver. Porden stops all other data.',
  },
  {
    figure: 'versions',
    title: 'Never sent twice',
    body: 'If an answer is lost, the result stays unknown. Porden reads what the receiver recorded. It does not send the task again.',
  },
  {
    figure: 'receiver',
    title: 'One request, one record',
    body: 'A request can arrive many times. The receiver keeps one record and one receipt.',
  },
  {
    figure: 'handoff-stage',
    title: 'Each organization keeps its data',
    body: 'Each organization has its own API, database and keys. Neither can access the systems of the other.',
  },
] as const satisfies readonly { figure: IlloName; title: string; body: string }[];
