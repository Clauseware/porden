# Vercel and Neon deployment

Porden runs as seven Vercel projects from this one repository, with one Neon Postgres project. The
single-host alternative is [`infra/standalone`](../standalone/README.md).

## What runs where

| Vercel project      | Root directory       | Framework | Serves                                         |
| ------------------- | -------------------- | --------- | ---------------------------------------------- |
| porden-web          | `apps/porden`        | Next.js   | Landing page and `/docs`                       |
| porden-dashboard    | `apps/dashboard-web` | Next.js   | Dashboard and the platform API at `/api/v1`    |
| porden-merchant     | `apps/merchant-web`  | Next.js   | Merchant site and its organization API         |
| porden-courier      | `apps/courier-web`   | Next.js   | Courier site and its organization API          |
| porden-platform-api | `apps/api`           | Hono      | Platform API (`PORDEN_SERVICE=platform`)       |
| porden-merchant-api | `apps/api`           | Hono      | Merchant API (`ORGANIZATION_ROLE=merchant`)    |
| porden-courier-api  | `apps/api`           | Hono      | Courier API (`ORGANIZATION_ROLE=courier`)      |

Browsers only use the four site URLs. Each site forwards API paths to its API project with the
rewrites in its `next.config.ts`, so sessions use first-party cookies:

- The dashboard forwards `/api/v1` and `/.well-known/jwks.json` to the platform API.
- The merchant and courier sites forward `/porden/v1` to the platform API. They forward `/api/*`,
  `/runtime/*`, `/.well-known/*` and the nsDeploy discovery files to their own organization API.

The three API projects share `apps/api`. [`apps/api/server.ts`](../../apps/api/server.ts) is the
Vercel entry, and `PORDEN_SERVICE` selects the API. [`apps/api/vercel.json`](../../apps/api/vercel.json)
selects the Bun runtime and bundles the nsDeploy runtime and network files.

## Origins

The APIs compare each request's `Origin` with the configured origins exactly. Signed approvals and
receipts also contain these origins. So:

- Only the production URLs work. Preview deployments are refused.
- Decide the URLs before the first deploy. If a URL changes later, older receipts can no longer be
  verified.

| Name in this guide | Value                                    |
| ------------------ | ---------------------------------------- |
| `DASHBOARD`        | Production URL of porden-dashboard       |
| `MERCHANT`         | Production URL of porden-merchant        |
| `COURIER`          | Production URL of porden-courier         |
| `PLATFORM_API`     | Production URL of porden-platform-api    |
| `MERCHANT_API`     | Production URL of porden-merchant-api    |
| `COURIER_API`      | Production URL of porden-courier-api     |

Each value is an origin, for example `https://porden-merchant.vercel.app`, with no path and no
trailing slash.

## 1. Neon

1. Create a Neon project.
2. Under **Roles**, create `porden_platform`, `porden_merchant` and `porden_courier`.
3. Under **Databases**, create `porden_platform`, `porden_merchant` and `porden_courier`. Make each
   database's owner the role with the same name.
4. Each organization can read only its own database. In the SQL editor, run this once in each
   database, connected as that database's owner. Replace `NAME` with the database name:

   ```sql
   REVOKE CONNECT ON DATABASE NAME FROM PUBLIC;
   GRANT CONNECT ON DATABASE NAME TO NAME;
   ```

5. For each database, copy two connection strings from **Connect**:
   - the **pooled** string (host contains `-pooler`), for the API at runtime;
   - the **direct** string, for migrations and provisioning only. Migrations hold session locks,
     which the pooler does not keep.

## 2. Secrets

Keep secrets in `tmp/vercel/`, which Git ignores. Never commit them or paste them in an issue.

- Session secrets and `PARTNER_SECRET`: at least 32 random characters each
  (`openssl rand -hex 32`). `PARTNER_SECRET` is the same value in the merchant and courier APIs.
- Signing keys: one P-256 key for each API. Vercel cannot mount files, so set the PEM as base64
  in `*_SIGNING_KEY_BASE64`:

  ```sh
  openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 | base64 -w0
  ```

  Keep a private copy of each key. Never replace a key in place: receipts it signed stop
  verifying.
- Provisioning record `tmp/vercel/provision.json`: the two organizations and their principals, in
  the format of [`platform-provision.ts`](../../apps/api/src/db/platform-provision.ts). Each
  organization has one human approver and one integration principal. The integration secrets are
  the `PORDEN_INTEGRATION_TOKEN` values below. The human logins sign in to the dashboard.

## 3. Vercel projects

Create the seven projects from this repository, with the root directories above. Keep **Include
files outside the root directory** turned on, because the sites import shared files from `apps/`
and the APIs import `packages/`. Set these environment variables for **Production**.

### porden-platform-api

| Variable                    | Value                                   |
| --------------------------- | --------------------------------------- |
| `PORDEN_SERVICE`            | `platform`                              |
| `PORDEN_DATABASE_URL`       | Pooled string for `porden_platform`     |
| `PORDEN_PUBLIC_ORIGIN`      | `DASHBOARD`                             |
| `PORDEN_ALLOWED_ORIGINS`    | `DASHBOARD,MERCHANT,COURIER`            |
| `PORDEN_SESSION_SECRET`     | Random secret                           |
| `PORDEN_SIGNING_KEY_BASE64` | Platform signing key                    |
| `PORDEN_SIGNING_KEY_ID`     | `porden-platform-v1`                    |

### porden-merchant-api and porden-courier-api

| Variable                      | Merchant API                        | Courier API                         |
| ----------------------------- | ----------------------------------- | ----------------------------------- |
| `PORDEN_SERVICE`              | `organization`                      | `organization`                      |
| `ORGANIZATION_ROLE`           | `merchant`                          | `courier`                           |
| `PUBLIC_ORIGIN`               | `MERCHANT`                          | `COURIER`                           |
| `PEER_ORIGIN`                 | `COURIER`                           | `MERCHANT`                          |
| `DATABASE_URL`                | Pooled string for `porden_merchant` | Pooled string for `porden_courier`  |
| `SESSION_SECRET`              | Random secret                       | A different random secret           |
| `PARTNER_SECRET`              | Shared random secret                | The same shared secret              |
| `DEMO_PASSWORD`               | Merchant demo sign-in password      | Courier demo sign-in password       |
| `SIGNING_KEY_BASE64`          | Merchant signing key                | Courier signing key                 |
| `SIGNING_KEY_ID`              | `porden-merchant-v1`                | `porden-courier-v1`                 |
| `PORDEN_API_ORIGIN`           | `DASHBOARD`                         | `DASHBOARD`                         |
| `PORDEN_INTEGRATION_TOKEN`    | Merchant integration secret         | Courier integration secret          |
| `PORDEN_ORGANIZATION_ID`      | Merchant organization ID            | Courier organization ID             |
| `PORDEN_PEER_ORGANIZATION_ID` | Courier organization ID             | Merchant organization ID            |
| `OPENROUTER_API_KEY`          | OpenRouter key (optional)           | OpenRouter key (optional)           |
| `OPENROUTER_MODEL`            | OpenRouter model (optional)         | OpenRouter model (optional)         |
| `GROQ_API_KEY`                | Groq key                            | Groq key                            |
| `GROQ_MODEL`                  | `openai/gpt-oss-120b`               | `openai/gpt-oss-120b`               |

The install step clones the pinned nsDeploy runtime into `vendor/` (see
[`vendor/README.md`](../../vendor/README.md)). Do not set `PORDEN_SKIP_NSDEPLOY` on the API projects.

### The four sites

| Project          | Variables                                                                                        |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| porden-web       | `PORDEN_SKIP_NSDEPLOY=1`                                                                         |
| porden-dashboard | `PORDEN_API_INTERNAL_ORIGIN=PLATFORM_API`, `PORDEN_SKIP_NSDEPLOY=1`                              |
| porden-merchant  | `API_INTERNAL_ORIGIN=MERCHANT_API`, `PORDEN_API_INTERNAL_ORIGIN=PLATFORM_API`, `PORDEN_SKIP_NSDEPLOY=1` |
| porden-courier   | `API_INTERNAL_ORIGIN=COURIER_API`, `PORDEN_API_INTERNAL_ORIGIN=PLATFORM_API`, `PORDEN_SKIP_NSDEPLOY=1`  |

The rewrites are fixed when a site is built. After you change an `*_INTERNAL_ORIGIN`, redeploy that
site.

## 4. Migrate and provision

Run these once from the repository root, with the pinned Bun, before the first deploy. Each API
project gets one env file in `tmp/vercel/` with its Vercel variables. A second file holds only the
direct connection string, so the migration does not go through the pooler.

```sh
bun --env-file=tmp/vercel/platform-api.env --env-file=tmp/vercel/platform-direct.env apps/api/src/db/platform-migrate.ts
bun --env-file=tmp/vercel/merchant-api.env --env-file=tmp/vercel/merchant-direct.env apps/api/src/db/migrate.ts
bun --env-file=tmp/vercel/courier-api.env --env-file=tmp/vercel/courier-direct.env apps/api/src/db/migrate.ts
PORDEN_PROVISION_FILE=tmp/vercel/provision.json bun --env-file=tmp/vercel/platform-api.env --env-file=tmp/vercel/platform-direct.env apps/api/src/db/platform-provision.ts
```

The `*-direct.env` files contain one line: `PORDEN_DATABASE_URL=…` for the platform, and
`DATABASE_URL=…` for the merchant and courier. Migrations are safe to repeat. Provisioning runs
once and fails if the records already exist.

## 5. Deploy

Vercel deploys production from the production branch (`main`). Deploy in this order:

1. porden-platform-api
2. porden-merchant-api and porden-courier-api
3. porden-dashboard, porden-merchant and porden-courier
4. porden-web

## 6. Check

```sh
curl -fsS PLATFORM_API/ready
curl -fsS MERCHANT_API/ready
curl -fsS COURIER_API/ready
curl -fsS DASHBOARD/.well-known/jwks.json
curl -fsS MERCHANT/.well-known/jwks.json
curl -fsS -o /dev/null -w '%{http_code}\n' MERCHANT/runtime/engine.js
```

Then run the browser check against the production URLs. It files a claim on the merchant site,
reviews it on the courier site, approves it in the dashboard and verifies the receipts across sites.
It uses a scripted model, so it calls no model provider.

```sh
PORDEN_DEPLOYED_DASHBOARD_ORIGIN=DASHBOARD \
PORDEN_DEPLOYED_MERCHANT_ORIGIN=MERCHANT \
PORDEN_DEPLOYED_COURIER_ORIGIN=COURIER \
PORDEN_DEPLOYED_PROOF=tmp/vercel/proof \
bun --env-file=tmp/vercel/browser-check.env tests/test_deployed_browser.ts
```

`browser-check.env` holds `MERCHANT_DEMO_PASSWORD`, `COURIER_DEMO_PASSWORD` and
`TEST_HUMAN_PASSWORD`, the human approvers' password from `provision.json`.

## Known limits

- **Rate limits are per instance.** The sign-in and receipt-verifier limits are counted in each
  function instance's memory, so on Vercel they are weaker than on one server.
- **The Bun runtime on Vercel is in beta.**
- **120 seconds before the first byte.** Vercel ends a rewritten request that has not answered in
  120 seconds. The model route always answers within 110 seconds. Listing courier claims can take
  longer only if the platform API is slow on every item.
- **Separate sites.** Each `*.vercel.app` URL is its own site to the browser. The courier window
  opened from the merchant site is a top-level window, so its `SameSite=Lax` session cookie still
  applies. Use the browser check to confirm this.
