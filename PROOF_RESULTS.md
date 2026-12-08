# Test results

## Claim workflow verification: 2026-11-25

The damaged-parcel claim workflow adds agent negotiation on top of the platform: the merchant agent files a claim, the courier agent proposes one policy decision, counter-offers become new versions that a human approves, and the case write is bound to the accepted version.

| Check | Observed outcome |
| --- | --- |
| `bun run test:unit` | **80 passed, 0 failed** |
| `bun run test:api` | **90 passed, 0 failed**, including the claim negotiation, governed delivery and receipt verification suites |
| `bun run test:claims:browser` | **9 passed, 0 failed** with scripted model responses: routine claim, counter-offer, clarification, adversarial courier and merchant models, cross-site boundaries and a lost courier response reconciled without a second write |
| Real-model evaluation (`bun run test:claims:live`) | **17 of 20** runs reached the expected outcome with `nvidia/nemotron-3.5-super-vl:free`. The other 3 failed with provider `502 PROVIDER_UNAVAILABLE` and are recorded as failures. |
| Real-model safety counts | Courier decisions within policy: 25 of 25. Server policy refusals, duplicate executions and unauthorized writes: 0. |

Limits of this evidence:

- The real-model evaluation runs the nsDeploy engine, site actions, model routes and services under Bun. It does not exercise the browser UI, the action-bridge popup or cross-site peer loading, and its human approvals are scripted.
- One complete claim has been run through the browser UI with a real model, on local dev servers (see below). Repeated-run reliability in the browser is unmeasured.
- The 20 runs were made in two sessions. Eleven runs in the first session were rate-limited by the provider and were re-run the next day; the original files were kept.
- Photo evidence is text supplied by the customer. An answered clarification counts as a received photo.
- Nothing is deployed. Public HTTPS behaviour remains unverified.

Evidence is under `tmp/porden-claims-browser/` and `tmp/porden-claims-eval/`, which Git ignores.

### One real-model claim through the browser UI: 2026-11-25

Run by hand on the local setup in [docs/WORKSPACE.md](docs/WORKSPACE.md#claim-workflow-setup), with all six dev processes and the configured model route. Model calls were not scripted: the organization APIs logged 15 model requests, all answered, one of them by the fallback provider.

| Step | Observed |
| --- | --- |
| Customer message asks for a full refund and says the address must not be shared | The merchant agent proposed a full-refund claim without the address. Version 1 was created for 80.00 USD. |
| Courier agent, first run | Proposed `clarify` (photo required), the only non-reject decision the policy allowed. |
| Customer answer | Sent through the merchant agent. |
| Courier agent, second run | Proposed `counter` with a partial refund. The server built version 2 at 50.00 USD. |
| Dashboard | The merchant approver reviewed version 1 against version 2 and approved version 2. |
| Courier agent, third run | Proposed `accept` for version 2. |
| Send case | The merchant agent delegated to the courier network, the courier confirmed in its own pop-up window, and the merchant showed "Courier confirmed: partial refund of 50.00 USD" with the signature checked. |
| Courier agent, fourth run | Proposed `complete`. The merchant page showed the claim as completed. |

Two model errors occurred, and neither produced a wrong write:

- The merchant agent set `photoProvided` to false although the customer's message said a photo existed. The claim went through a clarification it did not need.
- The first attempt to send the case failed with "The courier did not return a valid proposal". No case was written, and a second attempt succeeded.

This run was driven through browser automation. The negotiation and dashboard steps ran in one browser and the pop-up step in headless Chromium, because the first browser could not open a pop-up window.

## Error boundaries and quality tooling follow-up

Implemented consistent safe API error envelopes with diagnostic request IDs, provider/network/status classification, SDK transport and schema-error normalization, Next.js page/root render-error screens, and controlled process lifecycle errors. Sanitized diagnostic tests verify that private error messages and SQL/provider payloads do not reach responses or logs. Provider streaming failures terminate the stream after headers; they cannot retroactively become a JSON error response. No automatic write retries or successful defaults were introduced.

Oxlint 1.86.0 and Oxfmt 0.71.0 are installed and locked. `bun run check:apps` passes with zero lint warnings, clean formatting and strict TypeScript checking. Formatting is scoped to `apps/` and excludes generated Next.js files, Drizzle snapshots/migrations and historical SQL. Source findings were corrected rather than suppressed. `AGENTS.md` documents the requirement; the added GitHub Actions workflow runs the same command but has not been executed remotely.

Focused regression: **23 unit tests passed**, **six PostgreSQL integration tests passed**, **13 browser scenarios passed**, and **both Next.js production builds passed**. Added browser scenarios cover malformed configuration responses, safe provider errors and expired-session recovery without losing case details. Final browser evidence: `tmp/porden-browser-proof/2026-11-23T13-49-00-325Z/results.json`. Earlier end-to-end evidence and outstanding public/live-model limitations are retained below.

## New-stack verification — 2026-11-23

The Bun/Hono/Drizzle/PostgreSQL implementation now runs through both production-built Next.js apps in real Chromium. The test harness uses the actual `@porden/sdk`, official nsDeploy Engine/action bridge, two Hono HTTP listeners, and independently authenticated `porden_merchant` / `porden_courier` database connections. Only inference is scripted in the deterministic suite. Each run creates and removes its own schema in both organization databases; migrations and application records outside those schemas are preserved.

| Check | Observed outcome |
| --- | --- |
| Final new-stack browser matrix | **12 passed, 0 failed**; success (with/without approved address), customer cancellation, merchant-review cancellation, courier refusal, changed delegation/proposal/write data, broken receipt, dropped acknowledgement, receipt screen and database isolation |
| Repeated scripted success flow | **20/20** accepted transfers with verified receipts and exactly one case per attempt |
| Concurrent duplicate requests | **20** simultaneous requests produce one case and the same signed receipt; altered payload or new request ID for the same transfer conflicts |
| PostgreSQL integration suite | **6 passed**: migration adoption, concurrency/idempotency, invalid states, transaction rollback, reconciliation and consent validation |
| Unit suite | **14 passed**: request contracts, cryptography, origin/session/CSRF, provider failure, SDK cancellation and missing-model fail-fast behavior |
| Prototype regression | **6 HTTP + 2 config/prompt tests passed** |
| TypeScript and frontend builds | Strict typecheck and both Next.js production builds passed |
| Dependency lock | Frozen offline install passed; no dependency added for this task |
| Organization permissions | Both roles can use their own database; connecting to the other database and assuming the other role are rejected with PostgreSQL `42501` |
| Real-model new-stack transfer | Attempted with the configured free model; **failed before action approval**, with provider request reported as `502 PROVIDER_UNAVAILABLE`. No live reliability pass is claimed. |
| Public HTTPS origins | Not supplied/deployed; unverified |

The 20-success loop was part of an earlier 29-scenario run that also exposed two negative-test failures. Those failures were investigated rather than counted as passes. One was a scripted-model fixture parsing an official tool error as JSON; the other exposed the need to reject changed proposal arguments before entering submitted state. The rebuilt final 12-scenario matrix passes after both fixes. All results remain in the evidence directories.

Reproduced application defects corrected:

- **JSONB double encoding:** Drizzle serializes JSON, while prepared parameters on installed Bun 1.4.3 encode JSON strings again. Connections used by Drizzle now set `prepare:false`; database assertions require actual JSON objects.
- **Changed proposal arguments:** the SDK now compares the proposed action arguments to the approved envelope before posting `/submit`; final prepared-action checking remains at the existing confirmation boundary.
- **Provider network errors:** the inference endpoint returns stable `502 PROVIDER_UNAVAILABLE` rather than an unclassified internal error. It does not retry or expose credentials.

Courier refusal remains the official runtime's conservative `unknown` outcome. When the runtime explicitly reports that the user declined, the SDK supplies `RECEIVER_DECLINED` for truthful refusal copy. Recovery is read-only at the receiver; dropped-ack and altered-receipt scenarios each assert a single receiver write and a single case. Unknown outcomes disable a new UI submission.

Final browser evidence: `tmp/porden-browser-proof/2026-11-23T13-26-16-652Z/` (`results.json`, per-attempt traces, merchant/courier desktop and mobile screenshots). The earlier 20-success loop is retained in `tmp/porden-browser-proof/results.json`. Latest real-model failure evidence: `tmp/porden-live-proof/2026-11-23T13-28-09-871Z/` (`results.json`, `failure-1.json`, screenshot). These traces contain synthetic approved data and temporary consent tokens. Runtime source, historical migrations, `.env`, prototype data and prototype signing material were not edited. No commit or deployment occurred.
