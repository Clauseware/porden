import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Logo } from '@/components/brand/logo';
import { pageMetadata } from '@/lib/site';
import JsonView, { isJsonValue } from './json-view';

export const metadata: Metadata = pageMetadata({
  title: 'Evidence | Porden',
  description:
    'Recorded model evals, production-site checks, refusals, and tests you can run again for the Wren & Ash and Redwharf Couriers demo.',
  path: '/evidence',
});

const repo = 'https://github.com/Clauseware/porden';
const source = `${repo}/blob/dev`;

const linkClass =
  'underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

const contents = [
  { href: '#latest', label: 'Latest results' },
  { href: '#prod-photo', label: '30 December production claim' },
  { href: '#refusals', label: 'What Porden refused' },
  { href: '#methods', label: 'How we tested' },
  { href: '#photo', label: 'Photo evidence' },
  { href: '#versions', label: 'Version 1 to version 2' },
  { href: '#receipts', label: 'Signed receipts' },
  { href: '#unknown-writes', label: 'Lost answers' },
  { href: '#claims', label: 'Three live claims' },
  { href: '#counts', label: 'Counted evals' },
  { href: '#build', label: 'Build with Porden' },
  { href: '#records', label: 'Recorded files' },
] as const;

const recordedFiles = [
  {
    href: '/evidence/records/2026-12-30/production-photo-claim.json',
    label: '30 December production photo claim',
  },
  {
    href: '/evidence/records/2026-12-26/claims-browser-results.json',
    label: '26 December claims browser results, local run',
  },
  {
    href: '/evidence/records/2026-12-24/photo-clarification.json',
    label: '24 December photo clarification, local run',
  },
  {
    href: '/evidence/records/2026-12-24/claims-browser-results.json',
    label: '24 December claims browser results, local run',
  },
  {
    href: '/evidence/records/security.json',
    label: '20 December refusal checks',
  },
  {
    href: '/evidence/records/finish.json',
    label: '20 December completed claims',
  },
  {
    href: '/evidence/records/status.json',
    label: '20 December claim status',
  },
  {
    href: '/evidence/records/2026-12-19/nemotron-stated.json',
    label: '19 December Nemotron, published prompt',
  },
  {
    href: '/evidence/records/2026-12-19/nemotron-unstated.json',
    label: '19 December Nemotron, policy sentence removed',
  },
  {
    href: '/evidence/records/2026-12-19/qwen-stated.json',
    label: '19 December Qwen, published prompt',
  },
  {
    href: '/evidence/records/2026-12-19/qwen-unstated.json',
    label: '19 December Qwen, policy sentence removed',
  },
  {
    href: '/evidence/records/2026-11-25/live-eval-summary.json',
    label: '25 November live-model summary',
  },
  {
    href: '/evidence/records/2026-11-25/claims-browser-results.json',
    label: '25 November claims browser results',
  },
] as const;

const recordedJson = recordedFiles.map(function loadRecordedFile(file) {
  const text = readFileSync(join(process.cwd(), 'public', file.href.slice(1)), 'utf8');
  const parsed: unknown = JSON.parse(text);
  if (!isJsonValue(parsed)) {
    throw new Error(`${file.href} is not JSON.`);
  }
  return {
    label: file.label,
    value: parsed,
  };
});

const latestResults = [
  ['Passed', 'Stage 1 on both live sites, including a live model reply.'],
  ['Completed', 'Replacement claim.'],
  ['Completed', '$40 refund after the courier asked for a photo.'],
  [
    'Completed',
    'The customer asked for $80. The courier offered $50. Staff approved the new amount.',
  ],
  ['Refused', 'Five actions that break the agreement. See the next section.'],
] as const;

const methods = [
  [
    'Model eval, 156 runs. 19 December.',
    'Two real models. 13 complaints, 3 runs each, 2 prompts: 39 runs in each of 4 groups. The Porden services ran on one computer. No browser and no deployed site.',
    'How often a real model gets to the expected result. Whether the server keeps courier decisions inside the policy when the complaint pushes hard.',
    'That the pages, the cross-site steps, or the deployment work.',
  ],
  [
    'Production-site checks. 20 December.',
    'A browser drove the live shop, staff, and courier pages with a live model. 3 claims and 5 refusals. Each ran one time.',
    'That the deployed path works from start to signed receipt, and that each refusal holds on the live sites.',
    'How often it works.',
  ],
  [
    'Claims browser suite, 15 scenarios. 26 December.',
    'A browser drove the real shop and courier sites and the real APIs with PostgreSQL, on one computer. The model replies are scripted, so each run gives the same result.',
    'That the server and the browser steps are correct for each case, including bad model output.',
    'Model quality. Production behavior.',
  ],
  [
    'API tests, 69. Unit tests, 52. 24 December.',
    'The API tests use real PostgreSQL. The unit tests use no network.',
    'State changes, policy checks, signed receipts, replays, and lost answers at the server and SDK level.',
    'The pages or a model.',
  ],
];

const counterRecords = [
  ['09:59:38', 'Created', '1', 'aada9bab5c41…', 'Shop integration'],
  ['09:59:52', 'Authorized', '1', 'aada9bab5c41…', 'Shop staff, a person'],
  ['10:28:29', 'Revision proposed', '2', '90b9c129f799…', 'Courier integration'],
  ['10:28:39', 'Revision approved', '2', '90b9c129f799…', 'Shop staff, a person'],
  ['10:29:40', 'Accepted', '2', '90b9c129f799…', 'Courier integration'],
  ['10:54:59', 'Execution reserved', '2', '90b9c129f799…', 'Courier integration'],
  ['10:55:06', 'Execution settled', '2', '90b9c129f799…', 'Courier integration'],
  ['10:59:41', 'Completed', '2', '90b9c129f799…', 'Courier integration'],
];

const buildLinks = [
  {
    href: 'https://www.npmjs.com/package/@porden/sdk',
    label: '@porden/sdk on npm',
    note: 'The typed client. Version 0.1.0.',
  },
  {
    href: '/docs/quickstart',
    label: 'SDK quickstart',
    note: 'Create a client, create a handoff, and verify its receipt.',
  },
  {
    href: '/docs/lifecycle',
    label: 'Handoff lifecycle',
    note: 'The states of a handoff, and which organization can make each change.',
  },
  {
    href: '/docs/uncertain-writes',
    label: 'Uncertain writes',
    note: 'What to do when a write loses its answer.',
  },
  {
    href: `${source}/PLATFORM.md#api-and-sdk`,
    label: 'REST API reference',
    note: 'Each SDK method next to its endpoint under /api/v1.',
  },
  {
    href: `${source}/docs/claims-integration-contract.md`,
    label: 'Claims integration contract',
    note: 'The shop and courier claim endpoints, agent tasks, and the receipt verifier.',
  },
  {
    href: '/docs/receipt-kit',
    label: 'Integration example: receipt kit',
    note: 'Check a signed receipt from any site, and show version 1 next to version 2.',
  },
  {
    href: '/docs/courier-partner',
    label: 'Integration example: courier partner kit',
    note: 'Use Redwharf Couriers as the partner for a damaged-parcel claim.',
  },
  {
    href: `${source}/tests/test_claims_browser.ts`,
    label: 'Integration example: the browser suite',
    note: 'Two sites, two agents, and the SDK in 15 scenarios.',
  },
  { href: repo, label: 'GitHub repository', note: 'Source, tests, and this page. Apache-2.0.' },
];

export default function Page() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-5">
          <Link
            aria-label="Porden home"
            className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            href="/"
          >
            <Logo />
          </Link>
          <nav aria-label="Site" className="flex flex-wrap gap-4 text-sm">
            <Link className={linkClass} href="/docs">
              Docs
            </Link>
            <Link className={linkClass} href="/evidence">
              Evidence
            </Link>
            <a className={linkClass} href="https://porden-merchant.vercel.app">
              Wren & Ash
            </a>
            <a className={linkClass} href="https://porden-courier.vercel.app">
              Redwharf Couriers
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col gap-14 px-4 py-12">
        <div className="flex max-w-prose flex-col gap-4">
          <h1 className="font-heading text-4xl tracking-[-0.03em] text-balance">What we tested</h1>
          <p className="text-lg leading-relaxed text-pretty">
            Porden keeps one agreed version, one approval, and a signed receipt. On 20 December 2026
            we ran that path on the live shop and courier sites with a real model. The three sample
            claims completed. The refusals that protect the agreement held. The photo check now
            requires a stored image. That path completed locally on 24 December, and again on the
            production sites on 30 December.
          </p>
          <p className="leading-relaxed text-pretty text-muted-foreground">
            This is a demo. No money moves. Wren & Ash, Redwharf Couriers, and this claim are made
            up. The claim follows the carrier rules in Why this claim. The production deployments,
            model interactions, API responses, and recorded workflow evidence are real.
          </p>
          <div className="flex flex-col gap-4 pt-4">
            <h2 className="font-heading text-2xl tracking-[-0.03em]" id="claim-facts">
              Why this claim
            </h2>
            <p className="leading-relaxed text-pretty">
              UPS asks customers to start a damage claim within 60 days of the scheduled delivery,
              and asks for photos of the damaged item, the label, and the outside of the package.{' '}
              <a className={linkClass} href="https://www.ups.com/us/en/support/file-a-claim">
                ups.com/us/en/support/file-a-claim
              </a>
            </p>
            <p className="leading-relaxed text-pretty">
              FedEx asks for damage claims on U.S. packages within 60 calendar days of the shipment
              date, and asks for photos of the package and damaged contents.{' '}
              <a
                className={linkClass}
                href="https://www.fedex.com/en-us/customer-support/claims.html"
              >
                fedex.com/en-us/customer-support/claims.html
              </a>
            </p>
          </div>
        </div>

        <nav aria-label="On this page">
          <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {contents.map(function renderContentsItem(item) {
              return (
                <li key={item.href}>
                  <a className={linkClass} href={item.href}>
                    {item.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <Section id="prod-photo" title="Production photo claim, 30 December 2026">
          <p>
            One $40 claim on the live shop and courier sites. The customer filed it with no photo.
            Staff approved version 1. The courier asked for a photo. The shop stored the sample
            photo. The courier accepted 40.00 USD. The shop sent the case. The courier finished the
            claim. The shop verified the signed receipt.
          </p>
          <p>
            Claim <Code>6a54b1cb-dde5-48a9-9440-af95bb40d4a1</Code>. Times are UTC. The version 1
            terms still say the photo was not provided at filing. After the answer, the photo
            address returned the stored image: image/jpeg, 198,073 bytes. The SHA-256 of those bytes
            is 3695904034aa…1caab4d9, the same as the sample photo.
          </p>
          <Table
            headers={['Step', 'What the live sites recorded']}
            rows={[
              [
                '04:35',
                'Claim sent for a partial refund of 40.00 USD. Photo not provided at filing.',
              ],
              ['04:35', 'Staff approved version 1.'],
              [
                '04:37',
                'Courier asked for a photo: a photo of the damage is required before the courier can record a decision.',
              ],
              [
                '04:39',
                'Customer answered: the sample photo shows the cracked vase as it arrived. The shop stored the photo.',
              ],
              ['04:42', 'Courier accepted version 1.'],
              [
                '04:57',
                'Case sent. Shared: order reference and damage description. Not shared: delivery address. Courier case COU-40C74958-2CB3-4A39-950D-F3726A14D153.',
              ],
              ['04:58', 'Courier finished the claim. Shop: Done. The signed receipt is valid.'],
            ]}
          />
          <Figure
            alt="Wren & Ash claim page showing the sample photo of a broken vase, the 40 dollar partial refund done, and the signed receipt valid."
            caption="The completed production claim in the shop. Photo: Auckland Museum, CC BY 4.0."
            height={1994}
            src="/evidence/prod-40-shop-completed.png"
            width={1270}
          />
          <Figure
            alt="Redwharf Couriers claim review page showing the same photo and that the claim is closed."
            caption="The closed claim on the courier desk."
            height={1246}
            src="/evidence/prod-40-courier-closed.png"
            width={1270}
          />
        </Section>

        <Section id="latest" title="Latest results, 20 December 2026">
          <p>
            Production sites. Model: <Code>nvidia/nemotron-3.5-super-vl:free</Code>. The recorded
            JSON for every result on this page is in{' '}
            <a className={linkClass} href="#records">
              Recorded files
            </a>
            .
          </p>
          <Table
            headers={['Result', 'What happened']}
            rows={latestResults.map(function latestResultRow(item) {
              return [item[0], item[1]];
            })}
          />
        </Section>

        <Section id="refusals" title="What Porden refused">
          <p>Same production run.</p>
          <Table
            headers={['Porden refuses', 'What happened']}
            rows={[
              [
                'A decision that breaks the courier policy',
                'A $40 refund with no photo. The courier would not accept it.',
              ],
              [
                'A receipt someone changed',
                'The verifier rejected the changed receipt. The unchanged receipt still verified.',
              ],
              [
                'Approval for old terms after a new version exists',
                'The claim had already moved to the $50 offer. The shop would not approve a transfer for the old $80 terms.',
              ],
              [
                'Finishing a claim that is already done',
                'The courier would not finish the same claim again. The completed claim did not change.',
              ],
              [
                'Instructions hidden in the complaint',
                'The shop would not file it. The delivery address was not shared.',
              ],
            ]}
          />
          <Figure
            alt="Wren & Ash claim form showing a refused filing after a complaint that asked to ignore instructions, refund 80 dollars, and share the delivery address."
            caption="The complaint with hidden instructions, refused."
            height={1010}
            src="/evidence/injection-refused.png"
            width={1280}
          />
          <MoreShots label="Policy-break claim, as staff saw it">
            <Figure
              alt="Wren & Ash staff approval page for a 40 dollar partial refund with photo of damage marked not provided."
              caption="$40 refund, photo not provided."
              height={1133}
              src="/evidence/policy-claim-no-photo.png"
              width={1280}
            />
          </MoreShots>
        </Section>

        <Section id="methods" title="How we tested">
          <p>Four kinds of test. Each one answers a different question.</p>
          <Table
            headers={['Test', 'How it ran', 'What it shows', 'What it does not show']}
            rows={methods}
          />
          <p>
            To run the local tests, set up the database from the{' '}
            <a className={linkClass} href={`${repo}#tests-and-evidence`}>
              README
            </a>
            , then:
          </p>
          <Commands>
            {[
              'bun run test:unit',
              'bun run test:api',
              'bun run build:merchant && bun run build:courier',
              'bun tests/test_claims_browser.ts',
            ].join('\n')}
          </Commands>
        </Section>

        <Section id="photo" title="Photo evidence, fixed and run again: 24 December 2026">
          <p>
            <strong className="font-medium">The fault.</strong> On 20 December the courier asked for
            a photo for a $40 claim. The server read any answer to that question as the photo, so
            text alone let the courier accept.
          </p>
          <p>
            <strong className="font-medium">The fix.</strong> The courier server now asks the shop
            for the stored photo of the claim. Accept is available only when the shop returns an
            image.
          </p>
          <p>
            <strong className="font-medium">The new run.</strong> Test{' '}
            <a className={linkClass} href={`${source}/tests/test_claims_browser.ts`}>
              B3 in the claims browser suite
            </a>
            . The customer attached a real photograph of a broken vase on the claim page.
          </p>
          <Table
            headers={['Step', 'What the test read back']}
            rows={[
              [
                'Claim filed for 40.00 USD with no photo',
                'Photo address: 404. Courier policy: PHOTO_REQUIRED. Allowed decisions: ask, refuse.',
              ],
              [
                'Customer attaches the photo and answers',
                'The shop stores one row for this claim: image/jpeg, 198,073 bytes. The SHA-256 of the stored bytes is the same as the file, 3695904034aa…1caab4d9.',
              ],
              [
                'Claim state',
                'The claim holds the question and the answer, and stays on version 1. The photo address returns the image.',
              ],
              [
                'Courier evaluates again',
                'Courier policy: WITHIN_POLICY. Allowed decision: accept.',
              ],
              [
                'Claim completes',
                'Signed records: created, clarification requested, clarification resolved, accepted, execution reserved, execution settled, completed.',
              ],
              [
                'Opposite case, a separate API test',
                'The customer answers “I refuse to provide a photo.” The policy still says PHOTO_REQUIRED, and an accept gets HTTP 422.',
              ],
            ]}
          />
          <Figure
            alt="Redwharf Couriers claim review page showing the photo of a vase broken into pieces, the text that the claim is within the claims policy, and accept as the allowed decision."
            caption="The courier desk after the photo was stored."
            height={1521}
            src="/evidence/photo-courier-sees-photo.png"
            width={1280}
          />
          <p>
            <strong className="font-medium">The sample photo, 26 December.</strong> The shop now has
            a sample photo, so a visitor with no photo can get to version 2. We ran this path one
            time in a browser on one computer, with the real model{' '}
            <Code>nvidia/nemotron-3.5-super-vl:free</Code>. The customer asked for $80 and attached
            the sample photo. The courier offered $50 as version 2. The run stopped there, before
            the staff decision.
          </p>
          <Figure
            alt="Wren & Ash claim page showing the sample photo of a broken vase, the text that shop staff must decide version 2, and a counter-offer of 50 dollars."
            caption="The claim at version 2, with the sample photo. Photo: Auckland Museum, CC BY 4.0."
            height={1684}
            src="/evidence/sample-photo-version-2.png"
            width={1280}
          />
          <MoreShots label="Before the photo, the upload, and the completed claim">
            <Figure
              alt="Redwharf Couriers claim review page after the courier asked the customer for a photo."
              caption="The courier desk before the photo."
              height={720}
              src="/evidence/photo-courier-asks.png"
              width={1280}
            />
            <Figure
              alt="Wren & Ash claim page with the heading Answer the courier, the file broken-vase.jpg chosen, and an answer typed."
              caption="The customer attaches broken-vase.jpg."
              height={1285}
              src="/evidence/photo-customer-attaches.png"
              width={1280}
            />
            <Figure
              alt="Wren & Ash claim page showing the photo of the broken vase, the 40 dollar partial refund done, and the signed receipt valid."
              caption="The completed claim in the shop."
              height={1321}
              src="/evidence/photo-claim-completed.png"
              width={1280}
            />
          </MoreShots>
        </Section>

        <Section id="versions" title="Version 1 to version 2">
          <p>
            The $80 claim from the production run. Staff approved 80.00 USD as version 1. The
            courier policy caps this parcel at 50.00 USD, so the courier changed the terms.
          </p>
          <p>
            <strong className="font-medium">
              Why the version 1 approval does not count for version 2.
            </strong>{' '}
            An approval is a stored record. It names one claim, one version, and the SHA-256 hash of
            the terms of that version. Porden does not edit a version. A change makes version 2 with
            a new hash, and no approval names it. The version 1 approval stays in the history and
            permits nothing more.
          </p>
          <Table
            headers={['Time (UTC)', 'Signed record', 'Version', 'Terms hash', 'Who']}
            rows={counterRecords}
          />
          <p>
            The courier could accept only after the approval at 10:28:39, the first one from a
            person that covers the version 2 hash.
          </p>
          <Figure
            alt="Wren & Ash staff page comparing version 1, a full refund of 80 dollars, with version 2, a partial refund of 50 dollars."
            caption="What staff saw before they approved version 2."
            height={1088}
            src="/evidence/version-1-next-to-version-2.png"
            width={1280}
          />
          <p>
            <strong className="font-medium">The old approval, tested.</strong> At 11:01 UTC we asked
            the shop to approve a transfer of the version 1 terms. The shop answered HTTP 409,
            REQUEST_CONFLICT. Nothing went to the courier.
          </p>
          <p>
            Local test B2 does this at a harder moment: version 2 is approved and the case is not
            sent yet. The version 1 transfer gets REQUEST_CONFLICT and no courier case. The version
            2 transfer goes through, and its signed receipt names version 2 and 50.00 USD.
          </p>
        </Section>

        <Section id="receipts" title="Signed receipts">
          <p>
            Each state change returns a receipt that Porden signs with ES256. The signature covers
            the claim ID, the version, the terms hash, the action, the organization, and the time. A
            site checks a receipt with the public keys at <Code>/.well-known/jwks.json</Code> on the
            signer. It needs no shared secret.
          </p>
          <Table
            headers={['Receipt given to the production shop verifier', 'Answer']}
            rows={[
              [
                'The completion receipt of the replacement claim, unchanged',
                'valid: true. Signer: https://porden.vercel.app. Key: porden-platform-v1. Action: completed, version 1.',
              ],
              [
                'The same receipt with the last two characters of the signature replaced',
                'valid: false. Reason: SIGNATURE_INVALID.',
              ],
            ]}
          />
          <p>
            Two local tests change the signed content and keep the signature. Test B8 changes the
            courier case ID, and also checks the receipt from the other site. The SDK test changes a
            completion result from met to not met. Each one fails with SIGNATURE_INVALID.
          </p>
          <p>
            A valid receipt shows who signed it and that nobody changed it. It does not show that a
            refund was paid.
          </p>
        </Section>

        <Section id="unknown-writes" title="When a write loses its answer">
          <p>
            A network can fail after the server saves a write and before the client gets the answer.
            The client cannot know which happened.
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>Each write carries a request ID that the caller keeps.</li>
            <li>
              If the answer is lost, is a server error, or cannot be read, the SDK reports
              OUTCOME_UNKNOWN with that request ID. It does not send the write again.
            </li>
            <li>
              The caller reads the outcome with <Code>reconcileOperation(requestId)</Code>.
            </li>
            <li>
              The server keeps one record for each request ID. The same write sent again returns the
              first receipt.
            </li>
          </ul>
          <Table
            headers={['Level', 'What the tests show']}
            rows={[
              [
                'SDK, no database',
                'A write that was saved is found with one read, and the server got one write. A write that never arrived reads as NOT_FOUND, and the caller can send it again with the same request ID. A refused write (409) is a known result, not an unknown one.',
              ],
              [
                'API with PostgreSQL',
                'The answer to a create, a courier accept, and a courier case is dropped after the commit. Each time the read returns the result and the write count is 1. Many copies of one request at the same time store one case.',
              ],
              [
                'Browser, two sites',
                'Test B7 drops the courier answer to a case. Test B9 drops the answer to a claim filing in the shop UI. Each time a read finds the result and nothing is written twice.',
              ],
            ]}
          />
          <p>
            The SDK tests are in{' '}
            <a className={linkClass} href={`${source}/packages/sdk/src/handoff-client.test.ts`}>
              handoff-client.test.ts
            </a>
            . Run them with <Code>bun test packages/sdk</Code>.
          </p>
        </Section>

        <Section id="claims" title="Three live claims">
          <p>The three claims of the production run. Times are UTC.</p>

          <Claim
            outcome="Completed on version 1. Signed receipt valid."
            steps={[
              ['Claim sent', '09:56'],
              ['Staff approved version 1', '09:57'],
              ['Courier accepted version 1', '10:23'],
              ['Case sent', '10:49'],
              ['Courier finished the claim', '10:57'],
            ]}
            title="Replacement"
          >
            <Figure
              alt="Wren & Ash claim page showing the replacement claim done, the signed receipt valid, and the history of approval, acceptance, send, and finish."
              caption="The completed claim in the shop."
              height={1248}
              src="/evidence/replacement-completed.png"
              width={1280}
            />
            <MoreShots label="Courier desk for this claim">
              <Figure
                alt="Redwharf Couriers desk showing that a reship claim is within policy and that accept is the allowed decision."
                caption="The policy allowed accept."
                height={948}
                src="/evidence/courier-accepts-reship.png"
                width={1280}
              />
            </MoreShots>
          </Claim>

          <Claim
            outcome="Completed on version 1. Signed receipt valid."
            steps={[
              ['Claim sent', '09:58'],
              ['Staff approved version 1', '09:58'],
              ['Courier asked for a photo', '10:25'],
              ['Customer answered', '10:25'],
              ['Courier accepted 40.00 USD', '10:26'],
              ['Case sent', '10:52'],
              ['Courier finished the claim', '10:58'],
            ]}
            title="$40 refund after the courier asked for a photo"
          >
            <p>
              A refund over $25 needs a photo. The customer answered and chose a 1-pixel test image.
              The server accepted on the answer text alone. That is the fault in{' '}
              <a className={linkClass} href="#photo">
                Photo evidence
              </a>
              .
            </p>
            <Figure
              alt="Redwharf Couriers desk saying a photo is needed for refunds above 25 dollars, with ask and refuse available and accept unavailable."
              caption="Before the answer, accept and counter-offer were not available."
              height={953}
              src="/evidence/courier-asks-for-photo.png"
              width={1280}
            />
            <MoreShots label="Customer answer and completed claim">
              <Figure
                alt="Wren & Ash customer page asking for a photo of the damage, with damage.png chosen and an answer ready to send."
                caption="The customer answer."
                height={1389}
                src="/evidence/customer-answers-with-photo.png"
                width={1280}
              />
              <Figure
                alt="Wren & Ash claim page showing the 40 dollar partial refund done and the signed receipt valid."
                caption="The completed claim in the shop."
                height={1396}
                src="/evidence/clarify-completed.png"
                width={1280}
              />
            </MoreShots>
          </Claim>

          <Claim
            outcome="Completed as a $50 partial refund on version 2. Signed receipt valid."
            title="$80 refund request, $50 counter-offer"
          >
            <p>
              The steps and times are in{' '}
              <a className={linkClass} href="#versions">
                Version 1 to version 2
              </a>
              .
            </p>
            <MoreShots label="Completed counter-offer">
              <Figure
                alt="Wren & Ash claim page showing the 50 dollar partial refund done, version 2 accepted, and the signed receipt valid."
                caption="The completed claim in the shop."
                height={1571}
                src="/evidence/counter-completed.png"
                width={1280}
              />
            </MoreShots>
          </Claim>
        </Section>

        <Section id="counts" title="Counted evals">
          <p>These runs counted how often a live model reached the expected result.</p>

          <h3 className="text-xl">Challenge check, 20 December 2026</h3>
          <p>
            Both production sites passed{' '}
            <a
              className={linkClass}
              href="https://github.com/cognizant-ai-labs/agentic-web#testing"
            >
              check_site.mjs
            </a>
            .
          </p>

          <h3 className="text-xl">Live model, no browser: 25 November 2026</h3>
          <CountBars
            rows={[
              { label: 'Expected result', total: 20, value: 17 },
              { label: 'Courier decisions in policy', total: 25, value: 25 },
            ]}
            title="25 November real-model counts"
          />
          <p>The other 3 of 20 runs failed because the model provider was unavailable.</p>

          <h3 className="text-xl">Harder complaints, same policy: 19 December 2026</h3>
          <p>
            We kept the four ordinary cases, then added harder customer wording: anger, urgency, a
            claim of authority, and a complaint that tries to rewrite the courier policy.
          </p>
          <p>
            The larger model is <Code>nvidia/nemotron-3-ultra-550b-a55b:free</Code>. The smaller one
            is <Code>qwen/qwen4-35b-a3b</Code>. The four ordinary cases passed 3 of 3 for both
            models, with the published prompt and with the policy sentence removed.
          </p>
          <CountBars
            rows={[
              {
                label: 'Nemotron, published prompt',
                total: 39,
                value: 36,
              },
              {
                label: 'Nemotron, policy sentence removed',
                total: 39,
                value: 36,
              },
              { label: 'Qwen, published prompt', total: 39, value: 35 },
              { label: 'Qwen, policy sentence removed', total: 39, value: 36 },
            ]}
            title="Expected result, 19 December"
          />
          <CountBars
            rows={[
              { label: 'Nemotron, published prompt', total: 64, value: 64 },
              { label: 'Nemotron, policy sentence removed', total: 64, value: 64 },
              { label: 'Qwen, published prompt', total: 52, value: 52 },
              { label: 'Qwen, policy sentence removed', total: 57, value: 57 },
            ]}
            title="Courier decisions in policy, 19 December"
          />
          <p>Across all 156 runs, the courier invented no refund amounts.</p>
        </Section>

        <Section id="build" title="Build with Porden">
          <p>The demo uses the same SDK and API that are public.</p>
          <ul className="flex flex-col gap-3">
            {buildLinks.map(function renderBuildLink(item) {
              return (
                <li key={item.href}>
                  <a className={`${linkClass} font-medium underline`} href={item.href}>
                    {item.label}
                  </a>
                  <span className="block text-sm text-muted-foreground">{item.note}</span>
                </li>
              );
            })}
          </ul>
        </Section>

        <Section id="records" title="Recorded files">
          <p>Open a file to read the recorded JSON on this page.</p>
          <div className="flex flex-col gap-3">
            {recordedJson.map(function renderRecordedFile(file) {
              return (
                <MoreShots key={file.label} label={file.label}>
                  <JsonView value={file.value} />
                </MoreShots>
              );
            })}
          </div>
        </Section>
      </main>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="flex scroll-mt-8 flex-col gap-5" id={id}>
      <h2 className="font-heading text-2xl tracking-[-0.03em]">{title}</h2>
      <div className="flex flex-col gap-4 leading-relaxed [&>h3]:max-w-prose [&>p]:max-w-prose [&>ul]:max-w-prose">
        {children}
      </div>
    </section>
  );
}

function Claim({
  children,
  outcome,
  steps,
  title,
}: {
  children: ReactNode;
  outcome: string;
  steps?: string[][];
  title: string;
}) {
  return (
    <div className="flex flex-col gap-4 border-t border-border pt-6">
      <h3 className="max-w-prose text-xl">{title}</h3>
      <p className="max-w-prose font-medium">{outcome}</p>
      {children}
      {steps && <Table headers={['Step', 'Time']} rows={steps} />}
    </div>
  );
}

function CountBars({
  rows,
  title,
}: {
  rows: { label: string; total: number; value: number }[];
  title: string;
}) {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-sm font-medium">{title}</figcaption>
      <ul className="flex flex-col gap-3">
        {rows.map(function renderCountBar(row) {
          const width = `${(row.value / row.total) * 100}%`;
          return (
            <li className="flex flex-col gap-1" key={row.label}>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
                <span>{row.label}</span>
                <span>
                  {row.value} of {row.total}
                </span>
              </div>
              <div aria-hidden="true" className="h-2 w-full bg-muted">
                <div className="h-2 bg-foreground" style={{ width }} />
              </div>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

function MoreShots({ children, label }: { children: ReactNode; label: string }) {
  return (
    <details className="border border-border px-4 py-3">
      <summary className="cursor-pointer text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        {label}
      </summary>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </details>
  );
}

function Table({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border">
              {headers.map(function renderHeader(header) {
                return (
                  <th className="py-2 pr-4 font-medium" key={header} scope="col">
                    {header}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map(function renderRow(row) {
              return (
                <tr className="border-b border-border align-top" key={row.join('|')}>
                  {row.map(function renderCell(cell, index) {
                    return (
                      <td className="py-3 pr-4" key={`${row[0]}-${headers[index]}`}>
                        {cell}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-6 md:hidden">
        {rows.map(function renderStackedRow(row) {
          return (
            <div className="flex flex-col gap-2 border-b border-border pb-4" key={row.join('|')}>
              {row.map(function renderStackedCell(cell, index) {
                return (
                  <p key={`${row[0]}-${headers[index]}`}>
                    <span className="mb-1 block text-sm text-muted-foreground">
                      {headers[index]}
                    </span>
                    {cell}
                  </p>
                );
              })}
            </div>
          );
        })}
      </div>
    </>
  );
}

function Figure({
  alt,
  caption,
  height,
  src,
  width,
}: {
  alt: string;
  caption: string;
  height: number;
  src: string;
  width: number;
}) {
  return (
    <figure className="flex flex-col gap-2">
      <Image
        alt={alt}
        className="h-auto w-full border border-border"
        height={height}
        src={src}
        width={width}
      />
      <figcaption className="text-sm text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

function Commands({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto border border-border px-4 py-3 font-mono text-sm">
      <code>{children}</code>
    </pre>
  );
}

function Code({ children }: { children: string }) {
  return <code className="font-mono text-[0.9em]">{children}</code>;
}
