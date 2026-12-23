<p align="center">
  <img src="docs/porden-devpost-banner.webp" alt="Porden" />
</p>

<h1 align="center">Porden</h1>

<p align="center">
  Verification infrastructure for agreements between agents and organizations.
</p>

<p align="center">
  <a href="#live-demo">Live demo</a>
  &middot;
  <a href="#quality-of-the-idea">Quality</a>
  &middot;
  <a href="#local-development">Local development</a>
  &middot;
  <a href="#checks">Checks</a>
</p>

<p align="center">
  <a href="https://github.com/Clauseware/porden/actions/workflows/apps-quality.yml"><img src="https://github.com/Clauseware/porden/actions/workflows/apps-quality.yml/badge.svg?branch=dev" alt="Apps quality" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Clauseware/porden" alt="Licence: Apache 2.0" /></a>
  <img src="https://img.shields.io/badge/bun-1.4.3-C5A1C9" alt="Bun 1.4.3" />
</p>

<hr />

Porden is the verification layer beneath a two-site damaged-parcel claim demo. Wren & Ash files a claim; Redwharf Couriers reviews it against its own policy, can ask for information or counter the remedy, and records the final signed receipt.

Agents propose. Servers validate. Receipts prove what happened.

## Live demo

- [Porden](https://porden.vercel.app) — product site, docs and evidence
- [Wren & Ash](https://porden-merchant.vercel.app) — report a damaged parcel at `/claims/new`
- [Redwharf Couriers](https://porden-courier.vercel.app) — review claims at `/desk`

The shop and courier start a demo session automatically. No account is required for the judged flow.

> **Demo. Fictional businesses. No real refund is paid.**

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

## Quality of the idea

The demo is not just a delivery form. It shows agent negotiation across two organizations:

- **Counter-offers are versioned.** A changed remedy becomes a new version instead of silently changing an accepted claim.
- **People approve exact terms.** The shop office compares the versions and approves or refuses the current one.
- **Old consent cannot be reused.** Consent for an earlier version is rejected after a counter-offer.
- **Receipts are independently checkable.** The courier signs the completed result; the shop verifies the actor, version, resolution and terms digest.
- **The security boundary is visible.** Agents propose actions, while each organization's server enforces policy, approved fields and write safety.

Porden is useful beyond parcel claims: the same versioned agreement and receipt pattern fits freight quotes, insurance claims and procurement.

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

- [`docs/app-overview.md`](docs/app-overview.md) — detailed runtime, routes, contracts and security overview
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
