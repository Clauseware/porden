# Vercel and Neon deployment

Porden runs as four Vercel projects from this repository, with one Neon Postgres project.

## What runs where

| Vercel project  | Root directory      | Framework | Serves                                                     |
| --------------- | ------------------- | --------- | ---------------------------------------------------------- |
| porden-api      | `apps/api`          | Hono      | Platform API at `/`, merchant API at `/merchant`, courier API at `/courier` |
| porden          | `apps/porden`       | Next.js   | Landing page, `/docs` and the dashboard at `/dashboard`    |
| porden-merchant | `apps/merchant-web` | Next.js   | Merchant site                                              |
| porden-courier  | `apps/courier-web`  | Next.js   | Courier site                                               |

Browsers only use the three site URLs. Each site forwards API paths to porden-api with the rewrites in its `next.config.ts`, so sessions use first-party cookies:

- The Porden site forwards `/api/v1` and `/.well-known/jwks.json` to the platform API.
- The merchant and courier sites forward `/porden/v1` to the platform API, and their `/api/*`, `/runtime/*`, `/.well-known/*` and discovery files to their own organization API.

[`apps/api/server.ts`](../../apps/api/server.ts) is the Vercel entry: one function starts all three APIs and routes by path prefix. It mounts the APIs on a Hono app, so the Hono preset uses this file as the entry. [`apps/api/vercel.json`](../../apps/api/vercel.json) selects the Bun runtime, runs the function in Singapore (`sin1`) next to the Neon database, and bundles the nsDeploy runtime, the `packages/contracts` and `packages/sdk` sources and the files in `apps/api/public`. [`apps/api/tsconfig.json`](../../apps/api/tsconfig.json) points the build at the Bun types in the root `node_modules`.

## Origins

The APIs compare each request's `Origin` with the configured origins exactly. Signed approvals and receipts also contain these origins. So:

- Only the production URLs work. Preview deployments are refused.
- Decide the URLs before the first deploy. If a URL changes later, older receipts can no longer be verified.

| Name in this guide | Value                             |
| ------------------ | --------------------------------- |
| `API`              | Production URL of porden-api      |
| `PORDEN`           | Production URL of porden          |
| `MERCHANT`         | Production URL of porden-merchant |
| `COURIER`          | Production URL of porden-courier  |

Each value is an origin, for example `https://porden-merchant.vercel.app`, with no path and no trailing slash.

## 1. Neon

Each organization can read only its own database. So create the roles with SQL, not in the Neon Console. A role that you create in the Console, with the API or with `neon roles create` becomes a member of `neon_superuser`. That role can connect to every database and read and write all data. A role that you create with SQL does not get this membership.

1. Create a Neon project.
2. Connect to `neondb` as the project owner (`neondb_owner`) with `psql`. Do not use the SQL Editor for this step, because it keeps a history that includes the temporary password. Run this once for each `NAME`: `porden_platform`, `porden_merchant` and `porden_courier`. Replace `TEMPORARY` with a random value:

   ```sql
   CREATE ROLE NAME WITH LOGIN PASSWORD 'TEMPORARY';
   GRANT NAME TO current_user WITH INHERIT FALSE, SET TRUE;
   CREATE DATABASE NAME OWNER NAME;
   BEGIN;
   SET LOCAL ROLE NAME;
   REVOKE CONNECT, TEMPORARY ON DATABASE NAME FROM PUBLIC;
   COMMIT;
   ```

   Only the owner can revoke the access, so the `REVOKE` runs as `NAME`.

3. Replace each temporary password: `neon roles reset-password NAME`.
4. Check the result. Each role must show `false`, and each `datacl` must contain only `NAME=CTc/NAME`:

   ```sql
   SELECT rolname, pg_has_role(rolname, 'neon_superuser', 'MEMBER') FROM pg_roles WHERE rolname LIKE 'porden_%';
   SELECT datname, datacl FROM pg_database WHERE datname LIKE 'porden_%';
   ```

5. For each database, get two connection strings from **Connect**, or with `neon connection-string --role-name NAME --database-name NAME`, with `--pooled` for the pooled one:
   - the **pooled** string (host contains `-pooler`), for the API at runtime;
   - the **direct** string, for migrations and provisioning only. Migrations hold session locks, which the pooler does not keep.

[`neon.ts`](../../neon.ts) is the Neon CLI configuration for this project. It declares Postgres only. `neon link` writes the project and branch to `.neon`, which Git ignores. Run `neon deploy --no-env-pull` to apply `neon.ts`. Without that flag, it writes the project owner's `DATABASE_URL` to `.env.local`, which is the local configuration. The API does not read `DATABASE_URL`: it reads only the three URLs above.

## 2. Secrets

Keep secrets in `tmp/vercel/`, which Git ignores. Never commit them or paste them in an issue.

- Session secrets and `PARTNER_SECRET`: at least 32 random characters each (`openssl rand -hex 32`).
- Signing keys: one P-256 key for the platform, the merchant and the courier. Vercel cannot mount files, so set each PEM as base64:

  ```sh
  openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 | base64 -w0
  ```

  Keep a private copy of each key. Never replace a key in place: receipts it signed stop verifying.
- Provisioning record `tmp/vercel/provision.json`: the two organizations and their principals, in the format of [`platform-provision.ts`](../../apps/api/src/db/platform-provision.ts). Each organization has one human approver and one integration principal. The integration secrets are the `*_PORDEN_INTEGRATION_TOKEN` values below. The human logins sign in to the dashboard.

## 3. Vercel projects

Create the four projects from this repository, with the root directories above. Keep **Include files outside the root directory** turned on, because the sites import shared files from `apps/` and the API imports `packages/`. Set these environment variables for **Production**.

### porden-api

[`.env.prod.example`](../../.env.prod.example) lists these variables. Copy it to `.env.prod`, which Git ignores, fill it in, and paste it into the project's environment variables. Nothing loads `.env.prod` automatically, so production values never reach a local run. Local runs use `.env.local`.

Settings for one organization have the prefix `MERCHANT_` or `COURIER_`. The API reads each organization's peer from the other organization's values.

| Variable                    | Value                                          |
| --------------------------- | ---------------------------------------------- |
| `PORDEN_DATABASE_URL`       | Pooled string for `porden_platform`            |
| `PORDEN_PUBLIC_ORIGIN`      | `PORDEN`                                       |
| `PORDEN_ALLOWED_ORIGINS`    | `PORDEN,MERCHANT,COURIER`                      |
| `PORDEN_SESSION_SECRET`     | Random secret                                  |
| `PORDEN_SIGNING_KEY_BASE64` | Platform signing key                           |
| `PORDEN_API_ORIGIN`         | `PORDEN`                                       |
| `PORDEN_DEMO_LOGIN`         | Login of the merchant's human approver from `provision.json`, for the dashboard's one-click demo sign-in. Leave it out to turn the button off. |
| `PARTNER_SECRET`            | Random secret, shared by both organizations    |
| `FALLBACK_LLM_BASE_URL`     | OpenAI-compatible base URL used when OpenRouter is rate-limited or down, for example `https://api.groq.com/openai/v1`, `https://generativelanguage.googleapis.com/v1beta/openai` or `https://integrate.api.nvidia.com/v1` |
| `FALLBACK_LLM_API_KEY`      | Key for that provider                          |
| `FALLBACK_LLM_MODEL`        | Tool-calling model at that provider, for example `openai/gpt-oss-120b` on Groq |
| `OPENROUTER_API_KEY`        | OpenRouter key (optional)                      |
| `OPENROUTER_MODEL`          | OpenRouter model, for example `nvidia/nemotron-3-ultra-550b-a55b:free` (passes the live test) |

| Variable                            | Merchant (`MERCHANT_…`)             | Courier (`COURIER_…`)              |
| ----------------------------------- | ----------------------------------- | ---------------------------------- |
| `…PUBLIC_ORIGIN`                    | `MERCHANT`                          | `COURIER`                          |
| `…DATABASE_URL`                     | Pooled string for `porden_merchant` | Pooled string for `porden_courier` |
| `…SESSION_SECRET`                   | Random secret                       | A different random secret          |
| `…SIGNING_KEY_BASE64`               | Merchant signing key                | Courier signing key                |
| `…PORDEN_INTEGRATION_TOKEN`         | Merchant integration secret         | Courier integration secret         |
| `…PORDEN_ORGANIZATION_ID`           | Merchant organization ID            | Courier organization ID            |

For example, the merchant database is `MERCHANT_DATABASE_URL`. The install step clones the pinned nsDeploy runtime into `vendor/` (see [`vendor/README.md`](../../vendor/README.md)). Do not set `PORDEN_SKIP_NSDEPLOY` on porden-api.

### The three sites

Set the same two variables on porden, porden-merchant and porden-courier:

| Variable                     | Value |
| ---------------------------- | ----- |
| `PORDEN_API_INTERNAL_ORIGIN` | `API` |
| `PORDEN_SKIP_NSDEPLOY`       | `1`   |

The merchant site also needs `MERCHANT_PUBLIC_ORIGIN` set to `MERCHANT`. Shop staff uses that origin when it starts the demo approver session.

The rewrites are fixed when a site is built. After you change `PORDEN_API_INTERNAL_ORIGIN`, redeploy the sites.

## 4. Migrate and provision

Run these once from the repository root, with the pinned Bun, before the first deploy. They read only `tmp/vercel/direct.env`, which holds the three **direct** connection strings: `PORDEN_DATABASE_URL`, `MERCHANT_DATABASE_URL` and `COURIER_DATABASE_URL`.

```sh
bun --env-file=tmp/vercel/direct.env apps/api/src/db/migrate.ts
PORDEN_PROVISION_FILE=tmp/vercel/provision.json bun --env-file=tmp/vercel/direct.env apps/api/src/db/platform-provision.ts
```

Migrations are safe to repeat. Provisioning runs once and fails if the records already exist.

## 5. Deploy

The four Vercel projects are connected to this GitHub repository. Production branch is `dev`. A merge or push to `dev` deploys all four projects. Preview URLs are still refused by the origin checks.

If a Git deploy does not start, deploy from a clean checkout of `dev` with the Vercel CLI. Deploy porden-api first, then the three sites.

```sh
git worktree add --detach ../porden-deploy origin/dev
cd ../porden-deploy
vercel link --project porden-api
vercel deploy --prod
```

Repeat `vercel link` and `vercel deploy --prod` for porden, porden-merchant and porden-courier.

Use a clean checkout. An upload from a working folder also sends files that Git does not track.

After `vercel rollback`, a new production deployment does not replace the rolled-back one. Check the new deployment, then run `vercel promote <deployment URL>`.

## 6. Check

```sh
curl -fsS API/ready
curl -fsS API/merchant/ready
curl -fsS API/courier/ready
curl -fsS PORDEN/.well-known/jwks.json
curl -fsS MERCHANT/.well-known/jwks.json
curl -fsS -o /dev/null -w '%{http_code}\n' MERCHANT/runtime/engine.js
```

Then run the browser check against the production URLs. It files a claim on the merchant site, reviews it on the courier site, approves it in the dashboard and verifies the receipts across sites. It uses a scripted model, so it calls no model provider.

```sh
PORDEN_DEPLOYED_PORDEN_ORIGIN=PORDEN \
PORDEN_DEPLOYED_MERCHANT_ORIGIN=MERCHANT \
PORDEN_DEPLOYED_COURIER_ORIGIN=COURIER \
PORDEN_DEPLOYED_PROOF=tmp/vercel/proof \
bun --env-file=tmp/vercel/browser-check.env tests/test_deployed_browser.ts
```

`browser-check.env` holds `TEST_HUMAN_LOGIN` and `TEST_HUMAN_PASSWORD`: the merchant organization's human approver from `provision.json`.

## Known limits

- **One function, three databases.** Each cold start opens a pool to each of the three databases before it answers.
- **No sign-in on the merchant and courier sites.** Anyone with a site URL starts a demo session, can file or decide claims as the demo user, and uses the site's model. Only the rate limits bound this.
- **One-click dashboard sign-in.** With `PORDEN_DEMO_LOGIN` set, anyone with the Porden URL can sign in as that approver and decide the merchant's handoffs.
- **Rate limits are per instance.** The session, sign-in and receipt-verifier limits are counted in each function instance's memory, so on Vercel they are weaker than on one server.
- **The Bun runtime on Vercel is in beta.**
- **120 seconds before the first byte.** Vercel ends a rewritten request that has not answered in 120 seconds. The model route always answers within 110 seconds. Listing courier claims waits up to 20 seconds for each platform call.
- **The organization APIs reach the platform through the Porden site.** `PORDEN_API_ORIGIN` is the Porden site, because the platform signs its receipts with that origin. A call goes from porden-api to porden and back to porden-api.
- **Separate sites.** Each `*.vercel.app` URL is its own site to the browser. The courier window opened from the merchant site is a top-level window, so its `SameSite=Lax` session cookie still applies. Use the browser check to confirm this.
