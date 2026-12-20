/** Landing page copy and data. Sections import from here, so wording changes live in one place. */

import type { IlloName } from './components/illo';

/** Sections linked from the nav. */
export const navigation = [
  { href: '#how', label: 'How it works' },
  { href: '#guarantees', label: 'Guarantees' },
  { href: '#start', label: 'Start' },
  { href: '#developers', label: 'Developers' },
  { href: '/evidence', label: 'Evidence' },
  { href: '#faq', label: 'FAQ' },
];

export const repositoryUrl = 'https://github.com/Clauseware/porden';

export const installCommand = 'npm install @porden/sdk';

/** Footer link groups. Every link goes somewhere real. */
export const footerColumns = [
  {
    title: 'Product',
    links: [
      { href: '#how', label: 'How it works' },
      { href: '#guarantees', label: 'Guarantees' },
      { href: '#start', label: 'Start' },
      { href: '#developers', label: 'Developers' },
      { href: '#faq', label: 'FAQ' },
      { href: '/evidence', label: 'Evidence' },
      { href: '/docs/receipt-kit', label: 'Receipt kit' },
      { href: '/docs/courier-partner', label: 'Courier partner kit' },
    ],
  },
  {
    title: 'SDK',
    links: [
      { href: '/docs', label: 'Introduction' },
      { href: '/docs/quickstart', label: 'Quickstart' },
      { href: '/docs/lifecycle', label: 'Handoff lifecycle' },
      { href: '/docs/receipts', label: 'Signed receipts' },
      { href: '/docs/receipt-kit', label: 'Receipt kit' },
      { href: '/docs/courier-partner', label: 'Courier partner kit' },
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
  baseUrl: 'https://porden.vercel.app/api/v1',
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
    a: 'Yes. Run npm install @porden/sdk. The docs show how to create your first handoff.',
  },
  {
    q: 'Is this only for parcel claims?',
    a: 'No. The shop and courier are one worked example. The same five steps fit freight quotes, insurance claims and procurement. Porden core does not know the domain.',
  },
  {
    q: 'Is Porden ready for production?',
    a: 'Not yet. Porden is a working build for the Open Agentic Web Challenge. The shop and courier sites passed the Stage 1 conformance check on 20 December 2026. Repeated live-model runs in the browser are still limited.',
  },
];

/** The five steps of a handoff. `figure` picks the illustration on each card. */
export const steps = [
  {
    figure: 'approval',
    title: 'Draft',
    body: 'The shop agent turns a complaint into a structured claim and shares only the fields the customer approves.',
  },
  {
    figure: 'handoff-transfer',
    title: 'Negotiate',
    body: 'The courier agent reads the claim against its own policy. It can accept, ask a question, or make a counter-offer.',
  },
  {
    figure: 'acceptance',
    title: 'Approve one version',
    body: 'A person approves one exact version. Approval of version 1 does not carry over to version 2.',
  },
  {
    figure: 'locked-version',
    title: 'Refuse old consent',
    body: 'Consent given for version 1 is refused once version 2 is current.',
  },
  {
    figure: 'receipts',
    title: 'Verify',
    body: 'The courier signs a receipt. Anyone can verify it against published keys.',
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
