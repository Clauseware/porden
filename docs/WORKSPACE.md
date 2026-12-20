# Organization APIs and the claim workflow

The merchant and courier are two reference organizations. Each has its own website, its own API and its own database. Their APIs run in the one Porden API process (`apps/api`), under `/merchant` and `/courier`. The platform API is at the root of the same process. See [PLATFORM.md](../PLATFORM.md) for the platform itself.

| Part                      | Where                                                                                              |
| ------------------------- | -------------------------------------------------------------------------------------------------- |
| Organization API (Hono)   | `apps/api/src/app.ts`, one app per organization, joined by `apps/api/src/router.ts`                |
| Organization data         | Drizzle schemas in `apps/api/src/db/`, migrations in `apps/api/drizzle/{merchant,courier}`         |
| Browser SDK and contracts | `packages/sdk` and `packages/contracts`                                                            |
| Websites                  | `apps/merchant-web` and `apps/courier-web`, which forward API paths to their organization's API    |

## Local setup

Follow the [quick start in the README](../README.md#quick-start). It starts the API, the Porden site and both organization sites against the local Docker PostgreSQL.

All API settings are in the root `.env.local` (see [.env.example](../.env.example)):

- A setting for one organization has the prefix `MERCHANT_` or `COURIER_`, for example `MERCHANT_DATABASE_URL`. The API never reads an unprefixed organization setting, so the two organizations cannot share a database by mistake.
- `PARTNER_SECRET`, the model settings (`OPENROUTER_*`, `FALLBACK_LLM_*`) and `PORDEN_API_ORIGIN` are shared by both organizations.
- Each organization's peer origin and peer organization ID come from the other organization's `PUBLIC_ORIGIN` and `PORDEN_ORGANIZATION_ID`.

The organization APIs do not start without `FALLBACK_LLM_BASE_URL`, `FALLBACK_LLM_API_KEY` and `FALLBACK_LLM_MODEL`: the OpenAI-compatible provider that answers when OpenRouter is rate-limited or down. Groq, Gemini and NVIDIA all work. Keep the private keys stable; `bun run keys:generate` keeps existing keys. The two organization database roles cannot connect to each other's databases. The administrator role is only for initialization and isolated tests.

Merchant website: http://localhost:4100; courier: http://localhost:4200. Each site forwards its API, discovery, runtime and receiver bridge paths to `PORDEN_API_INTERNAL_ORIGIN` (default `http://127.0.0.1:5300`) under its own prefix. There are no private `NEXT_PUBLIC_*` settings.

The merchant and courier sites have no sign-in. Each page starts a demo session for the visitor. Open the courier site, then the merchant site. Fill in the synthetic damage case, review the exact fields, approve sharing, confirm the merchant review, and open the courier window for its independent approval. The merchant shows a verified receipt and links to the authenticated courier-owned record. Unknown outcomes offer read-only receipt recovery and disable new submissions. A demo session lasts one hour, with separate cookie names for each organization. It is not production identity: anyone who opens a site can act as its demo user.

## Claim workflow

The damaged-parcel claim workflow on each site’s `/` needs the platform as well as both organization APIs. Each organization API calls the platform with its own integration token. `bun run setup:platform:demo` writes these values to `.env.local`: the merchant acts as Company A and the courier as Company B. An organization API refuses to start if only some of its platform values are set.

1. File a claim at http://localhost:4100/claims/new and work it at http://localhost:4200/desk.
2. A courier counter-offer is decided in the dashboard at http://localhost:4000/dashboard by `a.approver`. Select **Sign in as the demo approver**, or sign in with the `secret` in `tmp/platform-demo/accounts.json`. The button uses `PORDEN_DEMO_LOGIN`, which `setup:platform:demo` sets.

Sending the case opens the courier's confirmation in a pop-up window, so use a browser that allows pop-ups for `localhost`. If the model returns an unusable proposal, the page reports "Not sent" and nothing is written; send the case again.

The endpoints, agent tasks and receipt verifier are documented in [claims-integration-contract.md](claims-integration-contract.md).

## Frontend integration

```ts
import { createPordenClient } from '@porden/sdk';
const client = createPordenClient({
  senderApiBaseUrl: '/api', runtimeAssetBaseUrl: '/runtime',
  model: 'your-configured-tool-calling-model',
  onEvent: event => updateTimeline(event),
});
await client.startSession();
const draft = await client.createDraft({
  recipientOrigin: 'http://localhost:4200', caseType: 'delivery_damage',
  data: {orderReference: 'DEMO-1042', damageDescription: 'Parcel damaged in transit'},
});
const outcome = await client.transfer({transferId: draft.id,
  approvedFields: ['orderReference', 'damageDescription'],
  confirm: review => showCustomerConsent(review),
});
// For unknown results: await client.reconcile(draft.id). Never repeat the write.
```

`confirm` must show the exact recipient and selected fields. Optional address data is excluded from inference and the receiver when absent from `approvedFields`. The SDK checks exact delegation and proposed action arguments before marking the transfer submitted, then checks the final prepared arguments at merchant review. The courier independently confirms its write. There is no custom agent transport or automatic write retry. Accepted status comes from server verification of the receiver-signed receipt. It means accepted, not resolved. The upstream runtime reports receiver refusal conservatively as `unknown`; the SDK returns `RECEIVER_DECLINED` when its receipt explicitly says the user declined, so the UI can explain the refusal without inventing a persisted rejection.

Fixtures are exported from `@porden/sdk/fixtures`: accepted, cancelled, unknown, a cryptographically valid synthetic signed receipt with public JWKS, and a bad signature. The fixture private key was discarded. These fixtures are not live-service evidence. Events fire only when observed; `receiver_confirmation_required` is reserved until upstream exposes a reliable popup event. A model proposal does not produce an acceptance event.

## API and contract decisions

Routes use `/api/v1` on each public origin. Both expose `/health`, `/ready`, public discovery/runtime assets and `/.well-known/jwks.json`. Login is `POST /api/v1/session` with `{password}`; authenticated GET returns a CSRF token. Writes require the exact public Origin, organization session and CSRF token.

Merchant supports `POST /transfers`, `GET /transfers/:id`, and POST suffixes `/approve`, `/submit`, `/outcome`, `/receipts`, `/reconcile` under `/api/v1`. `/outcome` accepts only `cancelled` or `unknown`; a client cannot mark itself accepted. `/api/config` now also publishes the configured recipient origin for the UI. Courier supports public `GET /api/v1/case-types`, first-party `POST /api/v1/cases`, partner-authenticated read-only `/api/v1/cases/by-request/:requestId` and `/by-transfer/:id`, and customer-session-protected `GET /api/v1/receipts/:id` for the receipt screen. The partner credential stays server-side. No public unauthenticated write endpoint is provided.

Design decisions:

- Stable transfer UUIDs come from the sender. The official runtime request ID remains intact in receiver storage and receipts; no lossy or new-ID write retry. Unique `(caller_origin, request_id)` and `(caller_origin, transfer_id)` prevent both duplicate classes.
- Official action arguments are `{transferId, caseType, data, approval}`. The signed approval binds recipient, transfer, fields, canonical data hash, demo subject and ten-minute expiry. The courier verifies it using the configured merchant's JWKS; it does not follow a caller-supplied key URL.
- Sender `draft_data` and `approved_data` preserve consent scope; drafts also store customer ownership. Accepted receipts persist with the case atomically and replay byte-for-byte. Signed receipts bind the exact payload hash in addition to IDs and field names.
- `/submit`, `/outcome` and `/reconcile` make persisted lifecycle and recovery explicit. Server-side reconciliation uses scoped transfer or request IDs; the demo UI reads a customer-session-protected receipt record.
- `rejected` remains a typed outcome for future definite refusals. The official runtime's ambiguous write failures remain `unknown`. A 404 during reconciliation also stays unknown because an earlier write may still be in flight.

Drizzle's Bun SQL adapter handles queries and transactions; Drizzle's migrator applies independent merchant/courier migration folders. Role and checksum guards remain active. Databases already initialized by the original SQL runner are adopted without recreating their tables. Never point both APIs at the same database. Future migrations must be additive; do not alter an applied SQL file.

Edit `merchant-schema.ts` or `courier-schema.ts`, then generate migrations with `bun run --cwd apps/api db:generate:merchant` or `db:generate:courier`. Review generated SQL before running `bun run db:migrate`. The initial foreign keys use unqualified references so isolated test schemas work through PostgreSQL's `search_path`; preserve that property for future migrations.

Use `prepare:false` for Bun SQL connections passed to Drizzle on Bun 1.4.3. Drizzle serializes JSON and array parameters; prepared inference in this Bun version double-encodes JSONB strings. Integration tests assert that draft and approved data are stored as JSON objects, not JSON strings. No existing migration or historical data was rewritten.

## Verification and current limits

API failures consistently return `{error:{code,message,requestId}}` and an `X-Request-Id` header. Provider connection, timeout, authentication, credit, model, rate-limit and upstream failures are distinguished. Server diagnostics retain safe system codes and stack locations without logging credentials, case payloads, SQL parameters or provider response bodies. Unexpected exceptions remain failed requests; they are not converted into success.

The SDK normalizes transport failures, invalid JSON, invalid response shapes and input failures into `PordenError`. Use `getErrorMessage(error)` for safe user-facing copy and the diagnostic reference. Streaming failures after headers terminate the stream and are logged; a started HTTP response cannot be replaced with a new JSON status. Transfer uncertainty still uses read-only reconciliation. The Next.js apps include page and root error boundaries, and expired merchant sessions can sign in again without losing entered case details. Startup, shutdown and migration failures exit unsuccessfully with controlled diagnostics.

The transfer browser suite uses the actual SDK, the upstream runtime, the two production Next.js sites, the organization APIs behind the one API address, and separate PostgreSQL organization credentials. It creates and removes a unique test schema in each organization's database. Both roles must be denied connection to the other database and denied `SET ROLE` to the other organization. Never point these tests at production.

```powershell
# Use an installed Playwright, or set HANDOFF_PLAYWRIGHT_MODULE to its index.mjs file URL.
# HANDOFF_CHROME optionally supplies the installed Chromium executable.
bun run build:merchant
bun run build:courier
bun run test:porden:browser
# Fixed synthetic inference responses, complete browser success flow repeated 20 times:
$env:PORDEN_RUNS='20'
bun run test:porden:browser
# Real provider; requires the configured model and key, no scripted inference:
$env:PORDEN_RUNS='1'
bun run test:porden:live
```

The browser suite covers customer consent, merchant review and courier approval, both cancellation points, explicit courier refusal, changed delegation/proposal/write payloads, invalid receipt signature, lost acknowledgement, authenticated receiver receipt display and mobile overflow. Recovery must leave exactly one receiver case and one write attempt. It does not add application retries. Optional `PORDEN_MERCHANT_DATABASE_URL` and `PORDEN_COURIER_DATABASE_URL` override the local organization connections; ports 4100, 4200 and 5300 must be free. Reports, synthetic traces and screenshots go into timestamped `tmp/porden-browser-proof/` or `tmp/porden-live-proof/` directories. See [PROOF_RESULTS.md](../PROOF_RESULTS.md) for observed outcomes.
