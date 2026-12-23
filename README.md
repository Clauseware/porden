<p align="center">
  <img src="docs/porden-devpost-banner.webp" alt="Porden" />
</p>

<h1 align="center">Porden</h1>

<p align="center">
  Open-source infrastructure for verifiable task handoffs across agents and organizations.
</p>

<p align="center">
  <a href="#live-demo">Live demo</a>
  &middot;
  <a href="#quick-start">Quick start</a>
  &middot;
  <a href="PLATFORM.md">Platform guide</a>
  &middot;
  <a href="#sdk">SDK</a>
  &middot;
  <a href="#contributing">Contributing</a>
</p>

<p align="center">
  <a href="https://github.com/Clauseware/porden/actions/workflows/apps-quality.yml"><img src="https://github.com/Clauseware/porden/actions/workflows/apps-quality.yml/badge.svg?branch=dev" alt="Apps quality" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Clauseware/porden" alt="Licence: Apache 2.0" /></a>
  <img src="https://img.shields.io/badge/bun-1.4.3-C5A1C9" alt="Bun 1.4.3" />
</p>

<hr />

## What is Porden?

Porden records agreements between agents working for different organizations.

A handoff has structured terms, an approval state, a receiver decision, execution rules and signed receipts. A change does not overwrite the old agreement: it creates a new version. The server decides whether that exact version is authorized; the model does not.

The repository includes:

- a generic Hono API and TypeScript SDK;
- shared Zod contracts;
- a Porden product site with docs and evidence; and
- a merchant/courier claim example built on the generic handoff lifecycle.

The claim example is fictional and does not issue a real refund.

## Live demo

- [Porden](https://porden.vercel.app) — product site, docs and recorded evidence.
- [Wren & Ash](https://porden-merchant.vercel.app) — report a damaged parcel at `/claims/new`.
- [Redwharf Couriers](https://porden-courier.vercel.app) — review claims at `/desk` and read the policy at `/policy`.

The merchant and courier sites start demo sessions automatically. No account is required for the judged flow.

The hosted action card is not guaranteed to render on every run. In a recent manual check, two Wren & Ash drafts—full refund without a photo, then replacement with explicitly no photo—returned raw action markup in the assistant text, and neither claim was confirmed. This does not establish that every run fails. If the card does not render, use the historical [evidence page](https://porden.vercel.app/evidence) as the fallback rather than presenting the draft as a confirmed claim.

### The short path

1. Open Wren & Ash and choose the full-refund sample on `/claims/new`.
2. Review the claim and the fields that will be shared, then confirm it.
3. Open the claim on the courier site. The courier policy can accept, ask for information or return a counter-offer.
4. For the counter-offer path, review the new version in the shop approval screen and approve or refuse the exact terms.
5. Return to the claim, let the courier complete it, and verify the signed receipt.

The public `/evidence` page records a production run of this flow: an `$80` request became a `$50` version-2 counter-offer, staff approved the new version, and the completed receipt verified. That page is recorded evidence, not a live counter or a fresh benchmark. Rerun the flow to verify current behavior; follow the event rules if they require fresh evidence.

## Why this is different

The useful part is not that an agent can send a message to another agent. It is what happens when the message becomes an agreement:

- **Policy is server-side.** The courier API computes the allowed decisions from its own policy and refuses proposals outside it.
- **Terms are versioned.** A counter-offer creates a new immutable version; version 1 remains on record.
- **Approval is version-specific.** A human approval applies to one handoff version, not to later changes.
- **Acceptance is separate.** The receiver must accept the approved version before execution.
- **Consent is scoped.** The merchant sends only customer-approved fields, and stale consent cannot authorize a later version.
- **Execution is bounded.** A protected write reserves an execution scope containing the action and parameter hash before it runs.
- **Receipts are verifiable.** Signed receipts bind the actor, organization, action, version and terms digest. Public keys are available at `/.well-known/jwks.json`.
- **Unknown writes stay unknown.** The SDK reconciles a lost result with a read instead of silently retrying the write.

The same core can support procurement, fulfillment, insurance claims or other cross-company workflows. The claim schema and courier policy live outside the generic handoff contract.

## How the claim works

1. **File:** Wren & Ash's agent proposes a claim from the customer's message. The merchant server adds order facts and prices from its own records.
2. **Review:** The customer reviews the proposed action and the fields to share.
3. **Evaluate:** Redwharf evaluates the claim against its policy. It can accept, clarify, reject or compute a counter-offer.
4. **Approve:** A counter-offer becomes a new version. The shop approves or refuses that exact version, and the courier accepts it before execution.
5. **Verify:** The courier completes the protected operation and signs a receipt. Wren & Ash verifies it across origins.

## Open Agentic Web integration

Each organization publishes an agent manifest, a network description, links, an action module and an action bridge. The merchant declares the courier as an allowed peer. The browser runtime loads that peer after consent and passes only the data allowed by the network configuration.

The implementation is in:

- `apps/api/src/agents.ts` — manifests, runtime assets, links and bridge routes;
- `apps/api/public/merchant.network.json` and `courier.network.json` — published networks;
- `apps/api/public/actions.js` — browser action registration;
- `vendor/nsdeploy` — the pinned browser runtime; and
- `tests/test_claims_browser.ts` — local interoperability and cross-origin checks.

The public manifests are deployed at the merchant and courier origins. The deployed `/evidence` page records Stage 1 results. The repository's deployed evidence is historical. We recommend rerunning the external conformance checker to verify current behavior; follow the event rules if they require a fresh run:

```sh
node conformance/check_site.mjs https://porden-merchant.vercel.app/
node conformance/check_site.mjs https://porden-courier.vercel.app/
```

The current source tree still contains older generic action/task-demo paths in addition to the claim flow. The live deployment and this checkout should not be assumed to be byte-for-byte identical.

## Quick start

Requirements:

- [Bun](https://bun.sh) 1.4.3;
- Node 22 or newer;
- Docker with PostgreSQL support; and
- Git, which is used to fetch the pinned nsDeploy runtime.

From the repository root:

```sh
bun install --frozen-lockfile
docker compose -f infra/postgres/compose.yml up -d --wait
bun run keys:generate
cp .env.example .env.local
```

Set `PARTNER_SECRET`, both organization session secrets and `FALLBACK_LLM_API_KEY` in `.env.local`, then create the demo platform data and migrate the databases:

```sh
bun run setup:platform:demo
bun run db:migrate
```

Start the services in separate terminals:

```sh
bun run dev:api
bun run dev:porden
bun run dev:merchant
bun run dev:courier
```

The API listens on `http://127.0.0.1:5300`. Each Next.js process prints its own local URL; use those printed URLs rather than assuming production ports.

## SDK

The generic client is published as [`@porden/sdk`](https://www.npmjs.com/package/@porden/sdk):

```sh
npm install @porden/sdk
```

The client supports handoff creation, approval, receiver acceptance, revisions, clarifications, authorization checks, execution reservation/settlement, receipt verification and operation reconciliation.

```typescript
import { createHandoffClient, HandoffWriteUnknown } from '@porden/sdk';

const porden = createHandoffClient({
  baseUrl: 'https://porden.vercel.app/api/v1',
  token: process.env.PORDEN_INTEGRATION_TOKEN,
});

try {
  const result = await porden.createHandoff({
    requestId: crypto.randomUUID(),
    receiverOrganizationId,
    terms: {
      goal: 'Purchase replacement supplies',
      constraints: ['Do not exceed the authorized budget'],
      acceptanceCriteria: ['Provide a purchase receipt'],
      budget: { amountMinor: 50000, currency: 'USD' },
    },
  });

  const receipt = await porden.verifyReceipt(result.receipt.signedReceipt);
  const authorization = await porden.getAuthorization(result.handoff.id, result.handoff.currentVersion);
  console.log(receipt.action, authorization.eligible);
} catch (error) {
  if (!(error instanceof HandoffWriteUnknown)) throw error;
  const result = await porden.reconcileOperation(error.operationId);
  console.log(result.handoff.status);
}
```

Request and response types come from the Zod schemas in [`packages/contracts`](packages/contracts). See [PLATFORM.md](PLATFORM.md#api-and-sdk) for the lifecycle-to-endpoint mapping.

## Architecture

```text
Browser
  ├── Porden site
  ├── Wren & Ash merchant site
  └── Redwharf Couriers site
          │
          └── Next.js rewrites to one Hono API process
                  ├── platform API at /
                  ├── merchant API at /merchant
                  └── courier API at /courier
                          │
                          └── PostgreSQL schemas for platform, merchant and courier data
```

The platform owns generic handoffs, versions, approvals, authorizations, executions and receipts. The organization APIs own claim facts, consent, photos, policy and operational writes.

Main implementation areas:

- `apps/api` — Hono API, platform services, organization services and database access;
- `apps/merchant-web` — Wren & Ash claim flow and approval UI;
- `apps/courier-web` — Redwharf policy and claims desk;
- `apps/porden` — landing page, docs and evidence;
- `packages/contracts` — shared Zod contracts;
- `packages/sdk` — typed platform and delivery clients;
- `infra/postgres` — local PostgreSQL; and
- `scripts` — setup and pinned runtime management.

For a lower-level walkthrough, see [`docs/app-overview.md`](docs/app-overview.md).

## Tests and evidence

Application quality checks:

```sh
bun run format
bun run check:apps
bun run test:unit
```

API tests use the disposable Docker database:

```sh
export PORDEN_TEST_DATABASE_URL='postgres://porden_admin:local-admin-only@127.0.0.1:54329/porden_test'
bun run test:api
```

The browser suite covers routine claims, clarification, counter-offers, stale-version refusal, policy refusal, cross-origin boundaries, unknown-write reconciliation, receipt tampering and Open Agentic Web publication:

```sh
bun tests/test_claims_browser.ts
```

Recorded results and screenshots are shown on [the evidence page](https://porden.vercel.app/evidence). The evidence includes live production runs from December 2026 and a single cold-browser timing sample; it is not a performance average.

## Limitations

- Wren & Ash and Redwharf Couriers are fictional organizations.
- The demo does not issue a real refund.
- The order system is synthetic and exists to demonstrate the server boundary.
- Model responses depend on provider availability, rate limits and configured keys.
- The public evidence is historical and must be rerun for a final submission.
- The current checkout contains both the newer claim flow and older dashboard/task-demo code; the deployed sites may be ahead of this worktree.
- The nsDeploy integration uses browser fetch-and-run artifacts. The manifest does not expose a public MCP facade.

## Documentation

- [PLATFORM.md](PLATFORM.md) — platform demo, identity, API and SDK reference.
- [docs/WORKSPACE.md](docs/WORKSPACE.md) — organization APIs, claim workflow and transfer flow.
- [docs/claims-integration-contract.md](docs/claims-integration-contract.md) — claim endpoints, agent tasks and receipt verifier.
- [docs/app-overview.md](docs/app-overview.md) — detailed runtime, route, lifecycle and security overview.
- [infra/vercel/README.md](infra/vercel/README.md) — Vercel and Neon deployment.
- [PROOF_RESULTS.md](PROOF_RESULTS.md) — recorded test results.
- [CONTRIBUTING.md](CONTRIBUTING.md) — development and test matrix.
- [vendor/README.md](vendor/README.md) — nsDeploy pin and update procedure.

## Contributing

Branch from `dev` and open a pull request into `dev`. Run `bun run format` and `bun run check:apps` first. See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md).

## Licence

Porden is licensed under the [Apache License 2.0](LICENSE). Third-party notices are in [NOTICE](NOTICE).

## Acknowledgements

The reference workflow runs on the [nsDeploy](https://github.com/cognizant-ai-labs/nsdeploy) browser runtime from Cognizant AI Lab, used unmodified under the Apache License 2.0.
