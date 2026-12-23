# Porden

Porden is the verification layer beneath a two-site damaged-parcel claim demo. Wren & Ash files a claim; Redwharf Couriers reviews it against its own policy, can ask for information or counter the remedy, and records the final signed receipt.

Agents propose. Servers validate. Receipts prove what happened.

## Live demo

- [Porden](https://porden.vercel.app) — product site, docs and evidence
- [Wren & Ash](https://porden-merchant.vercel.app) — report a damaged parcel at `/claims/new`
- [Redwharf Couriers](https://porden-courier.vercel.app) — review claims at `/desk`

The shop and courier start a demo session automatically. No account is required for the judged flow.

### Judge flow

1. Open Wren & Ash and report the damaged parcel.
2. Review the exact fields the shop will share and submit the claim.
3. Open the courier claim link and let the courier agent choose an allowed decision.
4. If the courier makes a counter-offer, open the shop office at `/office` and approve or refuse that exact version.
5. Follow any clarification or counter-offer until the courier records the result.
6. Verify the signed receipt from the claim page.

The Porden site is supporting evidence, not a required step in the demo. `/evidence` contains recorded browser, security and model results.

### Before submit

We re-ran the live claims eval and Stage 1 against the deployed Wren & Ash and Redwharf Couriers sites. The live eval completed all 3 expected cases with 0 model-call failures, 0 unauthorized side effects and 0 duplicate executions. Stage 1 passed on both live URLs. The earlier 20 December Stage 1 record is superseded by this rerun.

## What the demo proves

- The model cannot invent the amount, order facts or delivery address.
- The courier server rejects decisions outside its policy.
- A changed version invalidates earlier consent.
- A signed receipt binds the actor, version, resolution and terms digest.
- Unknown writes remain unknown until a read reconciles them; the client never retries a write silently.

## Local development

Requirements: Bun 1.4.3, Node 22+, Docker and Git.

```sh
bun install --frozen-lockfile
docker compose -f infra/postgres/compose.yml up -d --wait
bun run keys:generate
cp .env.example .env.local
bun run setup:platform:demo
bun run db:migrate
```

Set the required secrets in `.env.local`, including `FALLBACK_LLM_API_KEY` and the two organization session secrets. Start the services in separate terminals:

```sh
bun run dev:api
bun run dev:porden
bun run dev:merchant
bun run dev:courier
```

Local URLs:

| Service | URL |
| --- | --- |
| Porden | `http://localhost:3000` |
| Wren & Ash | `http://localhost:3001` |
| Redwharf Couriers | `http://localhost:3002` |
| API | `http://127.0.0.1:5300` |

## Checks

```sh
bun run format
bun run check:apps
bun run test:unit
```

API tests and the local live-model evaluator use the disposable Docker database:

```sh
PORDEN_TEST_DATABASE_URL='postgres://porden_admin:local-admin-only@127.0.0.1:54329/porden_test' bun run test:api
```

Never point schema-creating tests at production.

## Repository map

- `apps/merchant-web` — Wren & Ash claim UI
- `apps/courier-web` — Redwharf Couriers claim desk and policy UI
- `apps/porden` — landing page, docs and evidence
- `apps/api` — claim APIs, policy enforcement and receipt signing
- `packages/contracts` — shared Zod contracts
- `packages/sdk` — typed API clients
- `infra/postgres` — local PostgreSQL
- `scripts` — local setup and pinned runtime fetch

## License

Apache-2.0. See [LICENSE](LICENSE).
