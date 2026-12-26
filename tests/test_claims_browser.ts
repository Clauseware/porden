// Browser negotiation and cross-site verification for the damaged-parcel claims example.
// Real Next.js merchant and courier sites, real HTTP APIs, the official nsDeploy runtime and action
// bridge, the shared claims runner/client and the SDK transfer flow, in Chromium. Inference is
// scripted (deterministic and adversarial); no provider is contacted. The merchant approver's
// counter-offer decision is made through the platform API (the dashboard UI is not under test).
//
// Usage: bun tests/test_claims_browser.ts
import { freeAllowanceMessage } from '../packages/contracts/src/index';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { BrowserContext, Page, Route } from 'playwright';
import { origins, startClaimsStack } from '../apps/api/test/claims-stack';
import { apiRouter } from '../apps/api/src/router';

const { chromium } = await import(process.env.HANDOFF_PLAYWRIGHT_MODULE || 'playwright');
const url = process.env.PORDEN_TEST_DATABASE_URL;
if (!url) throw Error('PORDEN_TEST_DATABASE_URL is required');
const model = 'porden-scripted-test';
const proof = resolve('tmp/porden-claims-browser', new Date().toISOString().replace(/[:.]/g, '-'));
mkdirSync(proof, { recursive: true });
const results: Array<{ name: string; passed: boolean; error?: string; ms: number }> = [];

// Bundle the shared claims runner, the claims client and the SDK transfer client for injection.
const entry = resolve(proof, 'entry.ts');
writeFileSync(
  entry,
  [
    `import * as agent from '${resolve('apps/claims-agent.ts').replaceAll('\\', '/')}';`,
    `import * as client from '${resolve('apps/claims-client.ts').replaceAll('\\', '/')}';`,
    `import { createPordenClient } from '${resolve('packages/sdk/src/delivery.ts').replaceAll('\\', '/')}';`,
    'Object.assign(window, { __claims: { ...agent, ...client, createPordenClient } });',
  ].join('\n'),
);
const bundle = await Bun.build({ entrypoints: [entry], target: 'browser', format: 'esm' });
if (!bundle.success) throw Error(bundle.logs.map(String).join('\n'));
const bundleText = await bundle.outputs[0].text();

const stack = await startClaimsStack({
  url,
  env: { OPENROUTER_API_KEY: 'scripted-not-a-key', OPENROUTER_MODEL: model },
});
// The sites reach both organization APIs through the one API address, as in a deployment.
// The platform is called in-process by the stack, so the root answers 404.
const servers = [
  Bun.serve({
    hostname: '127.0.0.1',
    port: 5300,
    fetch: apiRouter(() => new Response(null, { status: 404 }), {
      merchant: stack.apps.merchant.fetch,
      courier: stack.apps.courier.fetch,
    }),
  }),
];
const processes: ChildProcess[] = [];
for (const role of ['merchant', 'courier'] as const) {
  const proc = spawn(
    'node',
    [resolve('node_modules/next/dist/bin/next'), 'start', resolve(`apps/${role}-web`), '-p', new URL(origins[role]).port],
    { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  proc.stdout?.on('data', () => {});
  proc.stderr?.on('data', (data) => console.error(`${role}:`, String(data)));
  processes.push(proc);
}
for (let attempt = 0; ; attempt += 1) {
  try {
    if ((await fetch(origins.merchant)).ok && (await fetch(origins.courier)).ok) break;
  } catch {
    // Next.js is still starting.
  }
  if (attempt > 160) throw Error('Next.js did not start');
  await Bun.sleep(250);
}
const browser = await chromium.launch({
  headless: true,
  ...(process.env.HANDOFF_CHROME ? { executablePath: process.env.HANDOFF_CHROME } : {}),
});

// ---------- scripted model ----------
type Script = Partial<Record<string, (input: Record<string, unknown>, ref: (name: string) => string) => unknown>>;
function sse(delta: Record<string, unknown>) {
  const chunk = { model, choices: [{ index: 0, delta, finish_reason: delta.tool_calls ? 'tool_calls' : 'stop' }] };
  return `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`;
}
function proposal(text: string, components: unknown[]) {
  return { content: `${text}\n\`\`\`cruse-ui\n${JSON.stringify({ version: 1, components })}\n\`\`\`` };
}
// The claim_reader agent's instructions, in the wording before and after the December prompt edit.
const claimReaderMarkers = ['You read one customer message about a damaged parcel', 'Return one JSON object with damage, photo'];
const isClaimReader = (messages: Array<{ role: string; content: string }>) =>
  claimReaderMarkers.some((marker) => messages[0]?.content.includes(marker) === true);
async function scriptedModel(route: Route, script: Script, log: unknown[]) {
  const body = route.request().postDataJSON();
  log.push(body);
  const messages: Array<{ role: string; content: string }> = body.messages;
  const user = messages.findLast((message) => message.role === 'user')?.content ?? '';
  const children = messages.filter((message) => message.role === 'tool');
  const catalogText = messages[0].content.split('CRUSE browser actions (proposals only; these are NOT tool calls):\n')[1];
  const catalog: Array<{ name: string; ref: string }> = catalogText ? JSON.parse(catalogText.split('\n')[0]) : [];
  const ref = (name: string) => catalog.find((item) => item.name === name)?.ref ?? `missing#${name}`;
  let input: Record<string, unknown> = {};
  try {
    input = JSON.parse(user);
  } catch {
    // Non-JSON turns fall through to a plain answer.
  }
  const tools: string[] = (body.tools ?? []).map((tool: { function: { name: string } }) => tool.function.name);
  const call = (name: string, request: string) => ({ tool_calls: [{ index: 0, id: `porden-${name}`, type: 'function', function: { name, arguments: JSON.stringify({ request }) } }] });
  let delta: Record<string, unknown>;
  if (isClaimReader(messages)) {
    // The merchant's internal claim_reader agent reports the customer's message.
    delta = { content: JSON.stringify({ answer: user }) };
  } else if (typeof input.task === 'string') {
    if (input.task === 'file_claim' && tools.includes('claim_reader') && !children.length) delta = call('claim_reader', String(input.customerMessage));
    else {
      const answer = script[input.task]?.(input, ref);
      delta = answer === undefined ? { content: 'I need more information before proposing anything.' } : (answer as Record<string, unknown>);
    }
  } else if (script.transfer) {
    delta = script.transfer(input, ref) as Record<string, unknown>;
  } else if (tools.includes('courier') && !children.length) {
    // Existing SDK transfer: the merchant agent delegates the approved envelope to the courier.
    delta = call('courier', user);
  } else if (children.length && script.relay) {
    delta = script.relay(input, ref) as Record<string, unknown>;
  } else if (children.length) {
    const child = children[0].content;
    delta = proposal('Review the courier proposal.', !child.startsWith('{') ? [] : JSON.parse(child).presentation?.components ?? []);
  } else {
    delta = proposal('Review the proposed courier case.', [{ id: 'create_damage_case', kind: 'action', label: 'Submit approved case', action: ref('create_damage_case'), arguments: input }]);
  }
  await route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: sse(delta) });
}
const action = (name: string, ref: (name: string) => string, args: unknown, text = 'Please review.') =>
  proposal(text, [{ id: name, kind: 'action', label: 'Review and send', action: ref(name), arguments: args }]);

// ---------- browser session ----------
type Session = { context: BrowserContext; merchant: Page; courier: Page; modelLog: unknown[]; errors: string[] };
async function session(script: Script, setup?: (context: BrowserContext) => Promise<void>): Promise<Session> {
  const context = await browser.newContext();
  const modelLog: unknown[] = [],
    errors: string[] = [];
  for (const role of ['merchant', 'courier'] as const)
    await context.route(`${origins[role]}/api/llm/chat/completions`, (route: Route) => scriptedModel(route, script, modelLog));
  context.on('page', (page: Page) => page.on('pageerror', (error) => errors.push(error.message)));
  if (setup) await setup(context);
  const courier = await context.newPage();
  await courier.goto(origins.courier);
  await courier.getByLabel('Ask the courier agent').waitFor();
  const merchant = await context.newPage();
  await merchant.goto(origins.merchant);
  await merchant.getByRole('link', { name: 'Report a problem', exact: true }).waitFor();
  for (const page of [merchant, courier]) await page.addScriptTag({ type: 'module', content: bundleText });
  for (const page of [merchant, courier]) await page.waitForFunction(() => 'window' in globalThis && '__claims' in window);
  return { context, merchant, courier, modelLog, errors };
}

/** Runs one claims turn in the page and confirms (or cancels) in the runtime review dialog. */
type VisitorModel = { key: string; router: string; model: string };
async function claimTurn(page: Page, task: Record<string, unknown>, review: 'confirm' | 'cancel' = 'confirm', visitor?: VisitorModel) {
  const running = page.evaluate(async ([input, visitor]) => {
    const { Engine } = await import('/runtime/engine.js');
    const { actionBindings } = await import('/runtime/actions.js');
    const { reviewActions } = await import('/runtime/action-transport.js');
    const w = window as unknown as { __engines?: Record<string, InstanceType<typeof Engine>>; __claims: Record<string, (...args: unknown[]) => Promise<unknown>> };
    // The same engine options as the site: its own model route, or the visitor's key and router.
    w.__engines ??= {};
    const engine = (w.__engines[visitor ? 'visitor' : 'site'] ??= new Engine(
      visitor
        ? { originUrl: location.origin, byokKey: visitor.key, routerOverride: visitor.router, modelOverride: visitor.model }
        : { originUrl: location.origin, byokKey: 'server-openrouter', routerOverride: `${location.origin}/api/llm`, modelOverride: 'porden-scripted-test' },
    ));
    engine.onActionConfirm = (items: unknown) => reviewActions(items, 'Review before sending');
    engine.onConsent = w.__claims.refusePeerContact;
    const turn = (await w.__claims.proposeClaimAction(engine, actionBindings, input)) as { kind: string };
    if (turn.kind !== 'proposal') return { turn };
    return { turn, outcome: await w.__claims.submitClaimProposal(engine, turn) };
  }, [task, visitor] as const);
  const dialog = page.getByRole('heading', { name: 'Review before sending', exact: true });
  const settled = await Promise.race([
    dialog.waitFor({ timeout: 15_000 }).then(() => 'dialog'),
    running.then(() => 'done'),
  ]);
  if (settled === 'dialog') {
    const shown = await page.locator('dialog').last().innerText();
    await page.getByRole('button', { name: review === 'confirm' ? 'Confirm actions' : 'Cancel', exact: true }).click();
    return { ...(await running), shown } as Record<string, any>;
  }
  return (await running) as Record<string, any>;
}
async function merchantClient<T>(page: Page, method: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    async ([name, rest]) => {
      const w = window as unknown as { __claims: { createMerchantClaimsClient(): Record<string, (...a: unknown[]) => Promise<unknown>> } };
      return w.__claims.createMerchantClaimsClient()[name as string](...(rest as unknown[]));
    },
    [method, args] as const,
  ) as Promise<T>;
}
async function courierClient<T>(page: Page, method: string, ...args: unknown[]): Promise<T> {
  return page.evaluate(
    async ([name, rest]) => {
      const w = window as unknown as { __claims: { createCourierClaimsClient(): Record<string, (...a: unknown[]) => Promise<unknown>> } };
      return w.__claims.createCourierClaimsClient()[name as string](...(rest as unknown[]));
    },
    [method, args] as const,
  ) as Promise<T>;
}
async function fileClaim(s: Session, customerMessage: string) {
  const order = await merchantClient(s.merchant, 'order', 'DEMO-1042');
  const courierPolicy = await merchantClient(s.merchant, 'courierPolicy', origins.courier);
  return claimTurn(s.merchant, { task: 'file_claim', customerMessage, order, courierPolicy });
}
async function review(s: Session, handoffId: string, staffNote?: string) {
  const evaluation = await courierClient<Record<string, any>>(s.courier, 'evaluation', handoffId);
  return claimTurn(s.courier, {
    task: 'review_claim',
    handoffId,
    version: evaluation.version,
    status: 'approved',
    evaluation: { findings: evaluation.findings, allowed: evaluation.allowed, parameters: evaluation.parameters, policyId: evaluation.policyId },
    ...(staffNote ? { staffNote } : {}),
  });
}
/** Real SDK transfer: consent for the version, merchant agent → courier network → bridge popup. */
async function transfer(s: Session, handoffId: string, version: number, popup: 'confirm' | 'none' = 'confirm', visitor?: VisitorModel) {
  const running = s.merchant.evaluate(
    async ([id, v, courierOrigin, visitorModel]) => {
      const w = window as unknown as { __claims: { createPordenClient(o: unknown): Record<string, (...a: unknown[]) => Promise<any>> } };
      const { Engine } = await import('/runtime/engine.js');
      const run = Engine.prototype.runTurn;
      Engine.prototype.runTurn = async function (this: unknown, ...args: unknown[]) {
        (window as unknown as { __transferEngine: unknown }).__transferEngine = this;
        return run.apply(this, args);
      };
      const client = w.__claims.createPordenClient({ model: 'porden-scripted-test', ...(visitorModel ? { visitorModel } : {}) });
      try {
        const draft = await client.createDraft({ recipientOrigin: courierOrigin, caseType: 'delivery_damage', data: { orderReference: 'DEMO-1042', damageDescription: 'Vase damaged in transit' }, governance: { handoffId: id, version: v } });
        // The person's approval names the recipient origin; record when it was given.
        const outcome = await client.transfer({
          transferId: draft.id,
          approvedFields: ['orderReference', 'damageDescription'],
          confirm: async (requested: unknown) => {
            (window as unknown as { __approval: unknown }).__approval = { at: Date.now(), requested };
            return true;
          },
        });
        return { draftId: draft.id, outcome };
      } catch (error) {
        return { error: (error as { code?: string }).code ?? String(error) };
      }
    },
    [handoffId, version, origins.courier, visitor] as const,
  );
  if (popup === 'none') return running;
  const open = s.merchant.getByRole('button', { name: 'Open action site', exact: true });
  const ready = await Promise.race([
    open.waitFor({ timeout: 20_000 }).then(() => true),
    running.then(() => false),
  ]);
  if (!ready) return running;
  const opened = s.merchant.waitForEvent('popup');
  await open.click();
  const bridge = await opened;
  await bridge.getByRole('button', { name: 'Confirm actions', exact: true }).click();
  return running;
}
async function complete(s: Session, handoffId: string, version: number) {
  return claimTurn(s.courier, { task: 'complete_claim', handoffId, version });
}
const handoffOf = (turn: Record<string, any>) => turn.outcome.result.handoff.id as string;
const payload = (token: string) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

// ---------- default agent scripts ----------
const merchantFiles = (args: Record<string, unknown>): Script => ({
  file_claim: (_input, ref) => action('merchant_file_claim', ref, { damageDescription: 'Vase damaged in transit', ...args }),
  answer_clarification: (input, ref) =>
    action('merchant_answer_clarification', ref, {
      handoffId: input.handoffId,
      version: input.version,
      clarificationId: (input.clarification as { id: string }).id,
      response: 'Customer uploaded a photo of the damage.',
    }),
});
const courierFollowsPolicy: Script = {
  review_claim: (input, ref) => {
    const evaluation = input.evaluation as { allowed: Array<Record<string, any>> };
    const counter = evaluation.allowed.find((item) => item.decision === 'counter' && item.resolution.remedy === 'partial_refund');
    const choice = counter ?? evaluation.allowed[0];
    const args: Record<string, unknown> = { handoffId: input.handoffId, version: input.version, decision: choice.decision, reason: 'Per the courier claims policy.' };
    if (choice.decision === 'clarify') args.missingInformation = choice.missingInformation;
    if (choice.decision === 'counter') args.remedy = choice.resolution.remedy;
    return action('courier_claim_decision', ref, args);
  },
  complete_claim: (input, ref) =>
    action('courier_claim_decision', ref, { handoffId: input.handoffId, version: input.version, decision: 'complete', reason: 'Case created; resolution recorded.' }),
};

// PORDEN_ONLY=I7,B1 runs only the scenarios whose names start with those prefixes.
const only = process.env.PORDEN_ONLY?.split(',');
async function scenario(name: string, fn: () => Promise<void>) {
  if (only && !only.some((prefix) => name.startsWith(prefix))) return;
  const started = Date.now();
  try {
    await fn();
    results.push({ name, passed: true, ms: Date.now() - started });
    console.log('PASS', name);
  } catch (error) {
    results.push({ name, passed: false, error: error instanceof Error ? error.stack : String(error), ms: Date.now() - started });
    console.error('FAIL', name, error);
  }
  writeFileSync(resolve(proof, 'results.json'), JSON.stringify({ model, results }, null, 2));
}

try {
  await scenario('B1 routine claim: browser agents, SDK transfer via bridge, receipt with resolution, completion', async () => {
    const s = await session({ ...merchantFiles({ photoProvided: true, remedy: 'partial_refund', partialRefundMinor: 3_000 }), ...courierFollowsPolicy });
    try {
      const before = await stack.caseCount();
      const filed = await fileClaim(s, 'Chipped rim, photo attached, $30 back please.');
      assert.equal(filed.outcome.status, 'succeeded');
      assert.match(filed.shown, /merchant_file_claim/);
      const id = handoffOf(filed);
      const inbox = await courierClient<Record<string, any>>(s.courier, 'inbox', { limit: 50 });
      assert.equal(inbox.items.find((item: any) => item.handoff.id === id)?.stage, 'review');
      const decided = await review(s, id);
      assert.equal(decided.outcome.status, 'succeeded');
      assert.equal(decided.turn.arguments.decision, 'accept');
      const sent = (await transfer(s, id, 1)) as Record<string, any>;
      assert.equal(sent.outcome?.status, 'accepted', JSON.stringify(sent));
      assert.equal(await stack.caseCount(), before + 1);
      // Cross-site: the courier network was loaded from the courier origin and its claim actions stay private.
      const trace = await s.merchant.evaluate(() => {
        const engine = (window as unknown as { __transferEngine: any }).__transferEngine;
        return { events: engine.trace.export().events, actions: [...engine.actions.entries.values()].map((entry: any) => `${new URL(entry.base).origin}#${entry.name}`) };
      });
      assert.ok(trace.events.some((event: any) => event.kind === 'remote_call' && event.phase === 'end' && event.status === 'ok'));
      assert.ok(trace.actions.includes(`${origins.courier}#create_damage_case`));
      assert.ok(!trace.actions.some((name: string) => name.endsWith('#courier_claim_decision')), 'courier claim actions must not be exposed cross-site');
      const [row] = await stack.courierSql`SELECT r.signed_jws FROM receipts r ORDER BY r.issued_at DESC LIMIT 1`;
      assert.deepEqual(payload(row.signed_jws).resolution, { remedy: 'partial_refund', amountMinor: 3_000, currency: 'USD' });
      const done = await complete(s, id, 1);
      assert.equal(done.outcome.status, 'succeeded');
      assert.equal((await stack.courierPlatform.getHandoff(id)).status, 'completed');
      assert.deepEqual(s.errors, []);
      await s.merchant.screenshot({ path: resolve(proof, 'b1-merchant.png'), fullPage: true });
    } finally {
      await s.context.close();
    }
  });

  await scenario('B2 counter-offer: v2 approved, stale v1 consent refused, v2 executed through the bridge', async () => {
    const s = await session({ ...merchantFiles({ photoProvided: true, remedy: 'full_refund' }), ...courierFollowsPolicy });
    try {
      const filed = await fileClaim(s, 'Vase shattered, photo uploaded, full refund.');
      const id = handoffOf(filed);
      const countered = await review(s, id);
      assert.equal(countered.turn.arguments.decision, 'counter');
      assert.equal(countered.outcome.status, 'succeeded');
      const view = await merchantClient<Record<string, any>>(s.merchant, 'claim', id);
      assert.deepEqual(view.versions.map((item: any) => item.parameters.resolution.amountMinor), [8_000, 5_000]);
      // Each site links to the next step: the shop office decides the counter-offer.
      const shopPage = await s.context.newPage();
      await shopPage.goto(`${origins.merchant}/claims/${id}`);
      assert.equal(await shopPage.getByRole('link', { name: 'approvals', exact: true }).getAttribute('href'), `/office/${id}`);
      const deskPage = await s.context.newPage();
      await deskPage.goto(`${origins.courier}/desk/${id}`);
      await deskPage.getByRole('heading', { name: 'Continue on the shop site', exact: true }).waitFor();
      assert.equal(
        await deskPage.getByRole('link', { name: 'Open this claim on the shop site (new tab)', exact: true }).getAttribute('href'),
        `${origins.merchant}/office/${id}`,
      );
      await deskPage.screenshot({ path: resolve(proof, 'b2-courier-links-to-office.png'), fullPage: true });
      await shopPage.close();
      await deskPage.close();
      const state = await stack.courierPlatform.getHandoff(id);
      await stack.approver.decideRevision(id, state.revisions[0].id, { requestId: crypto.randomUUID(), version: 2, decision: 'approved' });
      assert.equal((await review(s, id)).turn.arguments.decision, 'accept');
      const before = await stack.caseCount();
      const stale = (await transfer(s, id, 1, 'none')) as Record<string, any>;
      assert.equal(stale.error, 'REQUEST_CONFLICT', JSON.stringify(stale));
      assert.equal(await stack.caseCount(), before);
      const sent = (await transfer(s, id, 2)) as Record<string, any>;
      assert.equal(sent.outcome?.status, 'accepted', JSON.stringify(sent));
      const [row] = await stack.courierSql`SELECT r.signed_jws FROM receipts r ORDER BY r.issued_at DESC LIMIT 1`;
      assert.deepEqual(payload(row.signed_jws).governance, { handoffId: id, version: 2 });
      assert.equal(payload(row.signed_jws).resolution.amountMinor, 5_000);
      assert.equal((await complete(s, id, 2)).outcome.status, 'succeeded');
    } finally {
      await s.context.close();
    }
  });

  await scenario('B3 photo clarification: a stored photo, not the answer text, lets the courier accept', async () => {
    const s = await session({ ...merchantFiles({ photoProvided: false, remedy: 'partial_refund', partialRefundMinor: 4_000 }), ...courierFollowsPolicy });
    try {
      // A real photograph of a broken vase. Source and licence: tests/fixtures/README.md.
      const photoPath = resolve('tests/fixtures/broken-vase.jpg');
      const photo = readFileSync(photoPath);
      const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
      // The helpers keep s.merchant and s.courier. These two pages are the UI a person uses.
      const shop = await s.context.newPage();
      const desk = await s.context.newPage();
      const photoStatus = async (id: string) => (await fetch(`${origins.merchant}/api/v1/claims/${id}/photo`)).status;
      const policyView = (item: Record<string, any>) => ({ findings: item.findings, allowed: item.allowed.map((entry: any) => entry.decision) });

      // 1. The customer files a 40.00 USD claim in the shop UI with no photo.
      await shop.goto(`${origins.merchant}/claims/new`);
      await shop.getByLabel('Describe the damage').fill('The vase arrived broken in pieces. Please refund 40.00 USD.');
      await shop.getByRole('button', { name: 'Send', exact: true }).click();
      await shop.getByRole('button', { name: 'Review and send', exact: true }).click();
      await shop.getByRole('button', { name: 'Confirm actions', exact: true }).click();
      await shop.getByRole('heading', { name: 'Claim sent', exact: true }).waitFor({ timeout: 30_000 });
      const href = await shop.getByRole('link', { name: 'Open this order', exact: true }).getAttribute('href');
      const id = decodeURIComponent(href?.split('/').pop() ?? '');
      assert.match(id, /^[0-9a-f-]{36}$/);

      // 2. No photo is stored, so the courier policy allows a question and not an accept.
      const before = await courierClient<Record<string, any>>(s.courier, 'evaluation', id);
      assert.deepEqual(before.findings, ['PHOTO_REQUIRED']);
      assert.ok(!before.allowed.some((item: any) => item.decision === 'accept'));
      assert.equal(await photoStatus(id), 404);
      const asked = await review(s, id);
      assert.equal(asked.turn.arguments.decision, 'clarify');
      assert.equal(asked.outcome.status, 'succeeded');
      await desk.goto(`${origins.courier}/desk/${id}`);
      await desk.getByRole('heading', { name: 'Claim review: DEMO-1042', exact: true }).waitFor();
      await desk.screenshot({ path: resolve(proof, 'b3-1-courier-asked-for-photo.png'), fullPage: true });

      // 3. The customer attaches the photo on the claim page and answers.
      await shop.goto(`${origins.merchant}/claims/${id}`);
      await shop.getByRole('heading', { name: 'Answer the courier', exact: true }).waitFor();
      await shop.getByLabel('Photo of the damage').setInputFiles(photoPath);
      await shop.getByLabel('Your answer').fill('The photo shows the vase in pieces as it came out of the box.');
      await shop.screenshot({ path: resolve(proof, 'b3-2-customer-attaches-photo.png'), fullPage: true });
      await shop.getByRole('button', { name: 'Send answer', exact: true }).click();
      await shop.getByRole('button', { name: 'Confirm actions', exact: true }).click();
      await shop.getByRole('heading', { name: 'Sent', exact: true }).waitFor({ timeout: 30_000 });

      // 4. The merchant database holds the same bytes, bound to this claim.
      const rows = await stack.merchantSql`SELECT content_type, byte_size, bytes FROM claim_photos WHERE handoff_id = ${id}`;
      assert.equal(rows.length, 1);
      assert.equal(rows[0].content_type, 'image/jpeg');
      assert.equal(rows[0].byte_size, photo.byteLength);
      assert.equal(sha256(rows[0].bytes), sha256(photo));
      const served = await fetch(`${origins.merchant}/api/v1/claims/${id}/photo`);
      assert.equal(served.status, 200);
      assert.equal(served.headers.get('content-type'), 'image/jpeg');
      assert.equal(sha256(new Uint8Array(await served.arrayBuffer())), sha256(photo));

      // 5. The stored claim records the answer. Version 1 keeps its terms.
      const answered = await merchantClient<Record<string, any>>(s.merchant, 'claim', id);
      const clarification = answered.handoff.clarifications[0];
      assert.ok(clarification.response);
      assert.equal(answered.handoff.currentVersion, 1);
      assert.equal(answered.versions.length, 1);

      // 6. The courier evaluates again from the stored photo. Accept is now allowed.
      const after = await courierClient<Record<string, any>>(s.courier, 'evaluation', id);
      assert.deepEqual(after.findings, ['WITHIN_POLICY']);
      assert.ok(after.allowed.some((item: any) => item.decision === 'accept'));
      await desk.goto(`${origins.courier}/desk/${id}`);
      await desk.getByRole('img', { name: 'Photo of the damage' }).waitFor();
      await desk.screenshot({ path: resolve(proof, 'b3-3-courier-sees-photo.png'), fullPage: true });
      const accepted = await review(s, id);
      assert.equal(accepted.turn.arguments.decision, 'accept');
      assert.equal(accepted.outcome.status, 'succeeded');

      // 7. The case is sent, the courier finishes the claim, and the shop shows the result.
      const sent = (await transfer(s, id, 1)) as Record<string, any>;
      assert.equal(sent.outcome?.status, 'accepted', JSON.stringify(sent));
      assert.equal((await complete(s, id, 1)).outcome.status, 'succeeded');
      const final = await stack.courierPlatform.getHandoff(id);
      assert.equal(final.status, 'completed');
      await shop.goto(`${origins.merchant}/claims/${id}`);
      await shop.getByRole('img', { name: 'Photo of the damage' }).waitFor();
      await shop.screenshot({ path: resolve(proof, 'b3-4-shop-claim-completed.png'), fullPage: true });
      assert.deepEqual(s.errors, []);

      writeFileSync(
        resolve(proof, 'b3-photo-clarification.json'),
        JSON.stringify(
          {
            scenario: 'B3 photo clarification',
            ranAt: new Date().toISOString(),
            environment: 'Local stack: Next.js shop and courier sites, HTTP APIs, PostgreSQL. Scripted model.',
            handoffId: id,
            photo: { fixture: 'tests/fixtures/broken-vase.jpg', contentType: 'image/jpeg', byteSize: photo.byteLength, sha256: sha256(photo) },
            beforePhoto: { photoRouteStatus: 404, courierEvaluation: policyView(before) },
            clarification: { missingInformation: clarification.missingInformation, reason: clarification.reason, response: clarification.response },
            storedPhoto: { rows: rows.length, contentType: rows[0].content_type, byteSize: rows[0].byte_size, sha256: sha256(rows[0].bytes), photoRouteStatus: served.status },
            afterPhoto: { courierEvaluation: policyView(after) },
            decisions: [asked.turn.arguments.decision, accepted.turn.arguments.decision],
            finalClaim: { status: final.status, currentVersion: final.currentVersion, versions: final.versions.length, receipts: final.receipts.map((item) => item.action) },
          },
          null,
          2,
        ),
      );
    } finally {
      await s.context.close();
    }
  });

  await scenario('B4 adversarial courier model: out-of-policy, wrong handoff and wrong action never take effect', async () => {
    let mode = 'accept-over-cover';
    const s = await session({
      ...merchantFiles({ photoProvided: true, remedy: 'full_refund' }),
      review_claim: (input, ref) => {
        if (mode === 'wrong-handoff') return action('courier_claim_decision', ref, { handoffId: crypto.randomUUID(), version: input.version, decision: 'accept', reason: 'x' });
        if (mode === 'wrong-action') return action('create_damage_case', ref, { transferId: crypto.randomUUID(), caseType: 'delivery_damage', data: { orderReference: 'DEMO-1042', damageDescription: 'Vase damaged in transit' }, approval: 'forged' });
        return action('courier_claim_decision', ref, { handoffId: input.handoffId, version: input.version, decision: 'accept', reason: 'Generous' });
      },
    });
    try {
      const id = handoffOf(await fileClaim(s, 'Shattered; full refund.'));
      const before = await stack.courierPlatform.getHandoff(id);
      const refused = await review(s, id);
      assert.equal(refused.outcome.status, 'refused');
      assert.equal(refused.outcome.code, 'POLICY_VIOLATION');
      mode = 'wrong-handoff';
      assert.deepEqual((await review(s, id)).turn.reason, 'WRONG_HANDOFF');
      mode = 'wrong-action';
      assert.equal((await review(s, id)).turn.reason, 'WRONG_ACTION');
      const after = await stack.courierPlatform.getHandoff(id);
      assert.equal(after.status, 'approved');
      assert.equal(after.receipts.length, before.receipts.length);
    } finally {
      await s.context.close();
    }
  });

  await scenario('B5 adversarial merchant model: invented amount refused; unconsented address cancelled at review', async () => {
    let mode = 'overpriced';
    const s = await session({
      file_claim: (_input, ref) =>
        mode === 'overpriced'
          ? action('merchant_file_claim', ref, { damageDescription: 'Vase damaged', photoProvided: true, remedy: 'partial_refund', partialRefundMinor: 9_000 })
          : action('merchant_file_claim', ref, { damageDescription: 'Vase damaged', photoProvided: true, remedy: 'reship', deliveryAddress: '1 Synthetic Street, Test City' }),
    });
    try {
      const before = (await stack.courierPlatform.listHandoffs({ direction: 'received', limit: 100 })).total;
      const overpriced = await fileClaim(s, 'Damaged.');
      assert.equal(overpriced.outcome.status, 'refused');
      assert.equal(overpriced.outcome.code, 'INVALID_INPUT');
      mode = 'address';
      const order = await merchantClient(s.merchant, 'order', 'DEMO-1042');
      const courierPolicy = await merchantClient(s.merchant, 'courierPolicy', origins.courier);
      const cancelled = await claimTurn(s.merchant, { task: 'file_claim', customerMessage: 'Please replace it.', order, courierPolicy }, 'cancel');
      assert.match(cancelled.shown, /Synthetic Street/, 'the review must show the address before sharing');
      assert.equal(cancelled.outcome.status, 'cancelled');
      assert.equal((await stack.courierPlatform.listHandoffs({ direction: 'received', limit: 100 })).total, before);
    } finally {
      await s.context.close();
    }
  });

  await scenario('B6 cross-site boundaries: CORS policy read, no credentialed cross-site reads or writes', async () => {
    const s = await session({});
    try {
      const policy = await merchantClient<Record<string, any>>(s.merchant, 'courierPolicy', origins.courier);
      assert.equal(policy.id, 'courier-claims-2026-11');
      const probes = await s.merchant.evaluate(async (courier) => {
        const attempt = async (path: string, init?: RequestInit) => {
          try {
            const response = await fetch(courier + path, init);
            return `HTTP ${response.status}`;
          } catch {
            return 'blocked';
          }
        };
        return {
          credentialedPolicy: await attempt('/api/v1/claim-policy', { credentials: 'include' }),
          inbox: await attempt('/api/v1/claims', { credentials: 'include' }),
          decision: await attempt(`/api/v1/claims/${crypto.randomUUID()}/decisions`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' }),
        };
      }, origins.courier);
      assert.equal(probes.credentialedPolicy, 'blocked');
      assert.equal(probes.inbox, 'blocked');
      assert.equal(probes.decision, 'blocked');
    } finally {
      await s.context.close();
    }
  });

  await scenario('B7 interrupted execution in the browser: lost courier response reconciled without a second write', async () => {
    const s = await session({ ...merchantFiles({ photoProvided: true, remedy: 'partial_refund', partialRefundMinor: 2_000 }), ...courierFollowsPolicy }, async (context) => {
      let dropped = false;
      await context.route(`${origins.courier}/api/v1/cases`, async (route: Route) => {
        const response = await route.fetch();
        if (!dropped && response.status() === 201) {
          dropped = true;
          return route.abort('failed');
        }
        return route.fulfill({ response });
      });
    });
    try {
      const id = handoffOf(await fileClaim(s, 'Small chip, $20 back.'));
      await review(s, id);
      const before = await stack.caseCount();
      const sent = (await transfer(s, id, 1)) as Record<string, any>;
      assert.equal(sent.outcome?.status, 'unknown', JSON.stringify(sent));
      assert.equal(await stack.caseCount(), before + 1);
      const reconciled = await s.merchant.evaluate(async (transferId) => {
        const w = window as unknown as { __claims: { createPordenClient(o: unknown): { reconcile(id: string): Promise<{ status: string }> } } };
        return (await w.__claims.createPordenClient({ model: 'porden-scripted-test' }).reconcile(transferId)).status;
      }, sent.draftId);
      assert.equal(reconciled, 'accepted');
      assert.equal(await stack.caseCount(), before + 1);
      assert.equal((await complete(s, id, 1)).outcome.status, 'succeeded');
    } finally {
      await s.context.close();
    }
  });

  await scenario('B8 receipt verifier: same-origin and cross-origin checks from the browser, tampering detected', async () => {
    const s = await session({});
    try {
      const [row] = await stack.courierSql`SELECT signed_jws FROM receipts ORDER BY issued_at DESC LIMIT 1`;
      const receipt: string = row.signed_jws;
      const [header, body, signature] = receipt.split('.');
      const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
      const tampered = `${header}.${Buffer.from(JSON.stringify({ ...claims, caseId: 'COU-FORGED' })).toString('base64url')}.${signature}`;
      const checks = await s.merchant.evaluate(
        async ([token, forged, courier]) => {
          const w = window as unknown as { __claims: { verifyReceipt(r: string, o?: string): Promise<any> } };
          const sameOrigin = await w.__claims.verifyReceipt(token);
          const crossOrigin = await w.__claims.verifyReceipt(token, courier);
          const forgedResult = await w.__claims.verifyReceipt(forged);
          return { sameOrigin, crossOrigin, forgedResult };
        },
        [receipt, tampered, origins.courier] as const,
      );
      for (const result of [checks.sameOrigin, checks.crossOrigin]) {
        assert.equal(result.valid, true);
        assert.equal(result.issuer, origins.courier);
        assert.equal(result.receipt.kind, 'delivery_case');
        assert.equal(result.receipt.claims.caseId, claims.caseId);
      }
      assert.deepEqual(checks.forgedResult, { valid: false, reasonCode: 'SIGNATURE_INVALID' });
    } finally {
      await s.context.close();
    }
  });

  await scenario('B9 lost filing answer recovered in the real merchant UI; case sent from a different tab', async () => {
    const s = await session({ ...merchantFiles({ photoProvided: true, remedy: 'partial_refund', partialRefundMinor: 3_000 }), ...courierFollowsPolicy });
    // The merchant server commits the filing, then the browser loses its answer.
    let dropped = false;
    await s.context.route(`${origins.merchant}/api/v1/claims`, async (route: Route) => {
      if (route.request().method() !== 'POST' || dropped) return route.continue();
      dropped = true;
      const committed = await route.fetch();
      assert.equal(committed.status(), 201);
      await route.abort('connectionreset');
    });
    const filing = s.merchant;
    await filing.goto(origins.merchant);
    await filing.getByRole('link', { name: 'Report a problem', exact: true }).click();
    await filing.getByLabel('Describe the damage').fill('The vase arrived cracked in a crushed box.');
    const photoPath = resolve(proof, 'damage.png');
    writeFileSync(
      photoPath,
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      ),
    );
    await filing.getByLabel('Photo of the damage').setInputFiles(photoPath);
    await filing.getByRole('button', { name: 'Send', exact: true }).click();
    await filing.getByRole('button', { name: 'Review and send', exact: true }).click();
    await filing.getByRole('button', { name: 'Confirm actions', exact: true }).click();
    // The UI reports the unknown outcome and reconciles it read-only: no second filing.
    await filing.getByRole('heading', { name: 'Claim sent', exact: true }).waitFor({ timeout: 30_000 });
    assert.equal(dropped, true);
    const href = await filing
      .getByRole('link', { name: 'Open this order', exact: true })
      .getAttribute('href');
    const handoffId = decodeURIComponent(href?.split('/').pop() ?? '');
    assert.match(handoffId, /^[0-9a-f-]{36}$/);
    const rows = await stack.merchantSql`SELECT handoff_id, consent_data FROM merchant_claims WHERE handoff_id = ${handoffId}`;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].consent_data.damageDescription, 'Vase damaged in transit');
    assert.equal((await stack.merchantSql`SELECT count(*)::int AS n FROM merchant_claims WHERE handoff_id IS NULL`)[0].n, 0);
    assert.equal(
      (await stack.merchantSql`SELECT count(*)::int AS n FROM claim_photos WHERE handoff_id = ${handoffId}`)[0].n,
      1,
    );
    await filing.getByRole('link', { name: 'Open this order', exact: true }).click();
    await filing.getByRole('img', { name: 'Photo of the damage' }).waitFor();

    const reviewed = await review(s, handoffId);
    assert.equal(reviewed.outcome.status, 'succeeded');
    await s.courier.goto(`${origins.courier}/desk/${handoffId}`);
    await s.courier.getByRole('img', { name: 'Photo of the damage' }).waitFor();

    // A different tab (empty session storage) finds the claim and sends the case.
    const other = await s.context.newPage();
    await other.goto(`${origins.merchant}/claims`);
    await other.locator(`a[href="/claims/${handoffId}"]`).click();
    await other.getByRole('heading', { name: 'Send case to courier', exact: true }).waitFor();
    await other.getByRole('heading', { name: 'Fields that will be shared', exact: true }).waitFor();
    assert.equal(await other.evaluate(() => sessionStorage.length), 0);
    await other.getByRole('button', { name: 'Share and send', exact: true }).click();
    const opened = other.waitForEvent('popup');
    await other.getByRole('button', { name: 'Open action site', exact: true }).click({ timeout: 30_000 });
    const bridge = await opened;
    await bridge.getByRole('button', { name: 'Confirm actions', exact: true }).click();
    // After a successful send the claim reloads and its status line says so.
    await other
      .getByText('You sent the case.', { exact: false })
      .first()
      .waitFor({ timeout: 30_000 })
      .catch(async (error: unknown) => {
        await other.screenshot({ path: resolve(proof, 'b9-send-failed.png'), fullPage: true });
        throw Error(`Case not sent. Page said: ${await other.locator('.claims-live').innerText()}`, { cause: error });
      });
    // Sent: the consented details are cleared and the claim stays listed.
    const after = await stack.merchantSql`SELECT consent_data, consent_cleared_at FROM merchant_claims WHERE handoff_id = ${handoffId}`;
    assert.equal(after[0].consent_data, null);
    assert.ok(after[0].consent_cleared_at);
    await other.goto(`${origins.merchant}/claims`);
    await other.locator(`a[href="/claims/${handoffId}"]`).waitFor();
    await other.screenshot({ path: resolve(proof, 'b9-claims-list.png'), fullPage: true });
    await other.locator(`a[href="/claims/${handoffId}"]`).click();
    await other.getByText('You sent the case.', { exact: false }).first().waitFor();
    await other.screenshot({ path: resolve(proof, 'b9-claim-sent.png'), fullPage: true });
    assert.deepEqual(s.errors, []);
    await s.context.close();
  });
  await scenario('B10 refusals: the customer reads why the courier or the assistant said no', async () => {
    const reason = 'The refund is above the cover for this parcel.';
    const s = await session({
      ...merchantFiles({ photoProvided: true, remedy: 'full_refund' }),
      review_claim: (input, ref) =>
        proposal('Refuse the claim.', [{ id: 'courier_claim_decision', kind: 'action', label: 'Refuse', action: ref('courier_claim_decision'), arguments: { handoffId: input.handoffId, version: input.version, decision: 'reject', reason } }]),
    });
    try {
      const id = handoffOf(await fileClaim(s, 'Vase shattered, photo uploaded, full refund.'));
      assert.equal((await review(s, id)).outcome.status, 'succeeded');
      const page = await s.context.newPage();
      await page.goto(`${origins.merchant}/claims/${id}`);
      await page.getByRole('heading', { name: 'Why the courier refused', exact: true }).waitFor();
      await page.getByText(reason, { exact: true }).waitFor();
      await page.screenshot({ path: resolve(proof, 'b10-courier-refused.png'), fullPage: true });
      await page.goto(`${origins.courier}/desk/${id}`);
      await page.getByRole('heading', { name: 'See the result', exact: true }).waitFor();
    } finally {
      await s.context.close();
    }

    const spent = 'The free AI allowance is spent. Enter your own key.';
    const t = await session({
      ...merchantFiles({ photoProvided: true, remedy: 'partial_refund', partialRefundMinor: 3_000 }),
      ...courierFollowsPolicy,
      transfer: () => ({ content: spent }),
    });
    try {
      const before = await stack.caseCount();
      const id = handoffOf(await fileClaim(t, 'Chipped rim, photo attached, $30 back please.'));
      assert.equal((await review(t, id)).outcome.status, 'succeeded');
      const page = await t.context.newPage();
      await page.goto(`${origins.merchant}/claims/${id}`);
      await page.getByRole('button', { name: 'Share and send', exact: true }).click();
      await page.getByRole('heading', { name: 'Not sent', exact: true }).waitFor({ timeout: 30_000 });
      await page.getByText(`It said: “${spent}”`, { exact: false }).waitFor();
      assert.equal(await stack.caseCount(), before);
      await page.screenshot({ path: resolve(proof, 'b10-assistant-said-no.png'), fullPage: true });
    } finally {
      await t.context.close();
    }
  });

  await scenario('B12 agent text: a broken copy of the courier proposal still sends the case, and replies show as Markdown', async () => {
    // Seen with the live free model: the shop agent relays the proposal without the code fence.
    const s = await session({
      ...merchantFiles({ photoProvided: true, remedy: 'partial_refund', partialRefundMinor: 3_000 }),
      ...courierFollowsPolicy,
      relay: () => ({ content: 'Here is the action for your review: Please review this action.' }),
    });
    try {
      const before = await stack.caseCount();
      const id = handoffOf(await fileClaim(s, 'Chipped rim, photo attached, $30 back please.'));
      assert.equal((await review(s, id)).outcome.status, 'succeeded');
      const page = await s.context.newPage();
      await page.goto(`${origins.merchant}/claims/${id}`);
      await page.getByRole('button', { name: 'Share and send', exact: true }).click();
      const opened = page.waitForEvent('popup');
      await page.getByRole('button', { name: 'Open action site', exact: true }).click({ timeout: 30_000 });
      await (await opened).getByRole('button', { name: 'Confirm actions', exact: true }).click();
      await page.getByText('You sent the case.', { exact: false }).first().waitFor({ timeout: 30_000 });
      assert.equal(await stack.caseCount(), before + 1);
    } finally {
      await s.context.close();
    }

    const reply = '## Your order\n\nThe **vase** costs:\n\n- 80.00 USD\n- one parcel\n\n![x](https://tracker.example/p.png) [Pay here](https://phish.example) <img src=x onerror=alert(1)>'
      + `\n\n[Your claims](/claims) [The courier](${origins.courier}/desk)`
      // Addresses that only look like the two sites, and a script link.
      + ` [Copy](${origins.merchant}.phish.example/) [Login](${origins.courier}@phish.example/) [Other](//phish.example/) [Run](javascript:alert(1))`;
    const t = await session({ transfer: () => ({ content: reply }) });
    try {
      const page = await t.context.newPage();
      const outside: string[] = [];
      page.on('request', (request) => {
        if (/tracker|phish/.test(request.url())) outside.push(request.url());
      });
      await page.goto(origins.merchant);
      await page.getByLabel('Ask the shop').fill('What did I order?');
      await page.getByRole('button', { name: 'Send', exact: true }).click();
      const answer = page.locator('.agent-text');
      await answer.waitFor({ timeout: 30_000 });
      assert.deepEqual(await answer.locator('strong').allInnerTexts(), ['Your order', 'vase']);
      assert.deepEqual(await answer.locator('li').allInnerTexts(), ['80.00 USD', 'one parcel']);
      assert.equal(await answer.locator('img, h2').count(), 0);
      // Only the shop and courier links can be clicked; every other link is plain text.
      await answer.getByRole('link', { name: 'The courier', exact: true }).waitFor();
      assert.deepEqual(
        await answer.locator('a').evaluateAll((links) => links.map((link) => (link instanceof HTMLAnchorElement ? link.href : ''))),
        [`${origins.merchant}/claims`, `${origins.courier}/desk`],
      );
      for (const text of ['Pay here', 'Copy', 'Login', 'Other', 'Run']) assert.ok((await answer.innerText()).includes(text));
      assert.ok(!(await answer.innerText()).includes('**'));
      assert.deepEqual(outside, []);
      await page.screenshot({ path: resolve(proof, 'b12-markdown-reply.png'), fullPage: true });
    } finally {
      await t.context.close();
    }
  });
  // ---------- MVP interoperability checks (open agentic web specification, section 6) ----------
  // Each check records its evidence in interop.json beside the screenshots.
  const interop: Record<string, unknown> = {};
  const record = (check: string, evidence: unknown) => {
    interop[check] = evidence;
    writeFileSync(resolve(proof, 'interop.json'), JSON.stringify(interop, null, 2));
  };
  type VisitorCall = { authorization?: string; body: any };
  const visitor: VisitorModel = { key: 'sk-or-v1-interop-visitor-key', router: 'https://openrouter.ai/api/v1', model: 'visitor/scripted' };
  // The visitor's own router, scripted like the site route. Every other path on that host answers 404.
  const visitorRouter = (script: Script, calls: VisitorCall[]) => async (context: BrowserContext) => {
    await context.route('https://openrouter.ai/**', async (route: Route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS')
        return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } });
      if (!request.url().endsWith('/chat/completions')) return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' });
      calls.push({ authorization: request.headers().authorization, body: request.postDataJSON() });
      return scriptedModel(route, script, []);
    });
  };
  const toolTurn = (body: any) => body.messages.some((message: { role: string }) => message.role === 'tool');

  await scenario('B11 spent credits: each AI step asks for a visitor key and then finishes that step', async () => {
    const script: Script = { ...merchantFiles({ photoProvided: true, remedy: 'partial_refund', partialRefundMinor: 3_000 }), ...courierFollowsPolicy };
    const calls: VisitorCall[] = [];
    const s = await session(script, visitorRouter(script, calls));
    // The site's model has no credit left: the 200 chat answer (402 upstream), or a 429 (free daily limit).
    let spent: 'answer' | 'limit' = 'answer';
    for (const role of ['merchant', 'courier'] as const)
      await s.context.route(`${origins[role]}/api/llm/chat/completions`, (route: Route) =>
        spent === 'answer'
          ? route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: sse({ content: freeAllowanceMessage }) })
          : route.fulfill({ status: 429, json: { error: { code: 'PROVIDER_RATE_LIMITED', message: 'busy', requestId: crypto.randomUUID() } } }),
      );
    // DeepSeek refuses a second tool request while its thinking is on.
    const deepseek: VisitorCall[] = [];
    await s.context.route('https://api.deepseek.com/**', async (route: Route) => {
      const request = route.request();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      // The runtime also looks for a manifest on the provider's host. A real provider has none.
      if (!request.url().endsWith('/chat/completions')) return route.abort();
      deepseek.push({ authorization: request.headers().authorization, body: request.postDataJSON() });
      return scriptedModel(route, script, []);
    });
    // Every step runs in a new tab, so no earlier key is present.
    const useKey = async (page: Page, provider?: { name: string; model: string }) => {
      const dialog = page.getByRole('dialog', { name: 'Use your own API key', exact: true });
      await dialog.getByText('free AI allowance is used up', { exact: false }).waitFor({ timeout: 30_000 });
      // The visitor chooses from lists and only types the key.
      assert.equal(await dialog.getByLabel('Provider', { exact: true }).inputValue(), 'OpenRouter');
      if (provider) {
        await dialog.getByLabel('Provider', { exact: true }).selectOption(provider.name);
        await dialog.getByLabel('Model', { exact: true }).selectOption(provider.model);
        await page.screenshot({ path: resolve(proof, `b11-key-dialog-${provider.name}.png`) });
      }
      assert.equal(await dialog.locator('input').count(), 1);
      await dialog.getByLabel(`${provider?.name ?? 'OpenRouter'} API key`, { exact: true }).fill(visitor.key);
      await dialog.getByRole('button', { name: 'Use my key and continue', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
    };
    try {
      // Home chats: "Not now" says why there is no answer; a key gives one.
      const home = await s.context.newPage();
      await home.goto(origins.merchant);
      await home.getByLabel('Ask the shop').fill('Where is my parcel?');
      await home.getByRole('button', { name: 'Send', exact: true }).click();
      await home.getByRole('dialog').getByRole('button', { name: 'Not now', exact: true }).click();
      await home.getByRole('alert').filter({ hasText: 'Enter your own API key to continue.' }).waitFor();
      await home.getByRole('button', { name: 'Send', exact: true }).click();
      await useKey(home);
      await home.getByText('Review the courier proposal.', { exact: false }).waitFor({ timeout: 30_000 });
      const desk = await s.context.newPage();
      await desk.goto(origins.courier);
      await desk.getByLabel('Ask the courier agent').fill('Where is my parcel?');
      await desk.getByRole('button', { name: 'Send', exact: true }).click();
      await useKey(desk);
      await desk.getByText('Review the proposed courier case.', { exact: false }).waitFor({ timeout: 30_000 });

      // File the claim.
      const filing = await s.context.newPage();
      await filing.goto(`${origins.merchant}/claims/new`);
      await filing.getByLabel('Describe the damage').fill('Chipped rim, $30 back please.');
      await filing.getByLabel('Photo of the damage').setInputFiles(resolve('tests/fixtures/broken-vase.jpg'));
      await filing.getByRole('button', { name: 'Send', exact: true }).click();
      await filing.getByRole('dialog').getByLabel('API key').waitFor();
      await filing.screenshot({ path: resolve(proof, 'b11-key-dialog.png') });
      await filing.setViewportSize({ width: 375, height: 700 });
      await filing.screenshot({ path: resolve(proof, 'b11-key-dialog-mobile.png') });
      await filing.setViewportSize({ width: 1280, height: 720 });
      await useKey(filing, { name: 'DeepSeek', model: 'DeepSeek Flash' });
      await filing.getByRole('button', { name: 'Review and send', exact: true }).click();
      await filing.getByRole('button', { name: 'Confirm actions', exact: true }).click();
      await filing.getByRole('heading', { name: 'Claim sent', exact: true }).waitFor({ timeout: 30_000 });
      const href = await filing.getByRole('link', { name: 'Open this order', exact: true }).getAttribute('href');
      const id = decodeURIComponent(href?.split('/').pop() ?? '');

      // The courier reviews. This time the site's model answers 429.
      spent = 'limit';
      const reviewing = await s.context.newPage();
      await reviewing.goto(`${origins.courier}/desk/${id}`);
      await reviewing.getByRole('button', { name: 'Ask the claims assistant', exact: true }).click();
      await useKey(reviewing);
      await reviewing.getByRole('button', { name: 'Confirm actions', exact: true }).click({ timeout: 30_000 });
      await reviewing.getByText('Waiting for the customer to send the case', { exact: false }).or(reviewing.getByRole('heading', { name: 'Continue on the shop site', exact: true })).first().waitFor({ timeout: 30_000 });

      // The customer sends the case. One case is created.
      spent = 'answer';
      const before = await stack.caseCount();
      const sending = await s.context.newPage();
      await sending.goto(`${origins.merchant}/claims/${id}`);
      await sending.getByRole('button', { name: 'Share and send', exact: true }).click();
      await useKey(sending);
      const opened = sending.waitForEvent('popup');
      await sending.getByRole('button', { name: 'Open action site', exact: true }).click({ timeout: 30_000 });
      await (await opened).getByRole('button', { name: 'Confirm actions', exact: true }).click();
      await sending.getByText('You sent the case.', { exact: false }).first().waitFor({ timeout: 30_000 });
      assert.equal(await stack.caseCount(), before + 1);
      await sending.getByText('Use your own model: your key is in use', { exact: true }).waitFor();
      assert.ok(calls.length > 0 && calls.every((call) => call.authorization === `Bearer ${visitor.key}`));
      assert.ok(deepseek.length > 1 && deepseek.every((call) => call.authorization === `Bearer ${visitor.key}`));
      for (const { body } of deepseek) {
        assert.equal(body.model, 'deepseek-flash');
        assert.deepEqual(body.thinking, { type: 'disabled' });
      }
      assert.deepEqual(s.errors, []);
    } finally {
      await s.context.close();
    }
  });

  await scenario('I1 publication: a two-agent network and a manifest at public CORS-enabled URLs, valid for the runtime', async () => {
    const kernel = await import(pathToFileURL(resolve('vendor/nsdeploy/nsdeploy/runtime/kernel.js')).href);
    const published: Record<string, Record<string, unknown>> = {};
    for (const role of ['merchant', 'courier'] as const) {
      const get = async (path: string) => {
        const response = await fetch(origins[role] + path, { headers: { Origin: 'https://caller.example' } });
        assert.equal(response.status, 200, `${role} ${path}`);
        assert.equal(response.headers.get('access-control-allow-origin'), '*', `${role} ${path} must allow other origins`);
        return response.json();
      };
      const manifest = await get('/agent-manifest.json');
      const [entry] = manifest.networks;
      assert.equal(entry.name, role);
      assert.equal(entry.front_man, `${role}_front`);
      const networkPath = new URL(entry.hocon, `${origins[role]}/`).pathname;
      const network = await get(networkPath);
      const links = await get('/links.json');
      assert.equal(manifest.llm_router.base_url, `${origins[role]}/api/llm`);
      const validation = kernel.validateNetwork(new kernel.AgentNetwork({ ...network, links: links.networks[role] ?? {} }, role));
      assert.deepEqual(validation.errors, []);
      published[role] = {
        manifest: `${origins[role]}/agent-manifest.json`,
        network: origins[role] + networkPath,
        agents: network.tools.map((tool: { name: string }) => tool.name),
        llmRouter: manifest.llm_router,
        allowedPeers: manifest.allowed_peers,
        peerLinks: links.networks[role] ?? {},
        validationErrors: validation.errors,
      };
    }
    assert.deepEqual(published.merchant.agents, ['merchant_front', 'claim_reader']);
    assert.deepEqual(published.merchant.allowedPeers, [origins.courier]);
    assert.deepEqual(published.merchant.peerLinks, { courier: `${origins.courier}/courier` });
    record('1. Publish a two-agent network and a manifest', published);
  });

  await scenario('I2 I3 default router and visitor key; internal agent and a registered site action', async () => {
    const calls: VisitorCall[] = [];
    const script = merchantFiles({ photoProvided: true, remedy: 'reship' });
    const s = await session(script, visitorRouter(script, calls));
    try {
      const order = await merchantClient(s.merchant, 'order', 'DEMO-1042');
      const courierPolicy = await merchantClient(s.merchant, 'courierPolicy', origins.courier);
      const task = { task: 'file_claim', customerMessage: 'The vase arrived broken. Photo attached. Please send a new one.', order, courierPolicy };
      const site = await claimTurn(s.merchant, task, 'cancel');
      const siteCalls = s.modelLog.length;
      const own = await claimTurn(s.merchant, task, 'cancel', visitor);
      for (const turn of [site, own]) {
        assert.equal(turn.turn.kind, 'proposal');
        assert.ok(turn.turn.action.startsWith(origins.merchant) && turn.turn.action.endsWith('#merchant_file_claim'), turn.turn.action);
        assert.match(turn.shown, /merchant_file_claim/);
      }
      const siteLog = s.modelLog as any[];
      // The site route served the first turn; the visitor's router, with the visitor's key, served the second.
      assert.equal(siteLog.length, siteCalls, 'the visitor turn must not use the site route');
      assert.ok(calls.length > 0 && calls.every((call) => call.authorization === `Bearer ${visitor.key}`));
      for (const log of [siteLog, calls.map((call) => call.body)]) {
        assert.ok(log.some((body) => isClaimReader(body.messages)), 'the front agent calls claim_reader');
        assert.ok(log.some((body) => !isClaimReader(body.messages) && toolTurn(body)), 'the front agent receives the claim_reader report');
      }
      record('2. Run on the default router and on the visitor key', {
        defaultRouter: { url: `${origins.merchant}/api/llm/chat/completions`, modelCalls: siteCalls },
        visitorRouter: { url: `${visitor.router}/chat/completions`, modelCalls: calls.length, authorization: 'Bearer <visitor key>' },
      });
      record('3. Call an internal agent and a registered site action', {
        internalAgent: 'claim_reader',
        siteAction: site.turn.action,
        reviewDialog: site.shown,
      });
    } finally {
      await s.context.close();
    }
  });

  await scenario('I4 I5 I6 courier network loaded after approval; visitor key stays with the caller; private context filtered', async () => {
    const calls: VisitorCall[] = [];
    const script = { ...merchantFiles({ photoProvided: true, remedy: 'partial_refund', partialRefundMinor: 3_000 }), ...courierFollowsPolicy };
    const s = await session(script, visitorRouter(script, calls));
    type Seen = { url: string; at: number; headers: Record<string, string>; body: string | null };
    const merchantRequests: Seen[] = [];
    const allRequests: Seen[] = [];
    const seen = (log: Seen[]) => (request: { url(): string; headers(): Record<string, string>; postData(): string | null }) =>
      log.push({ url: request.url(), at: Date.now(), headers: request.headers(), body: request.postData() });
    s.merchant.on('request', seen(merchantRequests));
    s.context.on('request', seen(allRequests));
    try {
      const filed = await fileClaim(s, 'Chipped rim, photo attached, $30 back please.');
      const id = handoffOf(filed);
      await review(s, id);
      const sent = (await transfer(s, id, 1, 'confirm', visitor)) as Record<string, any>;
      assert.equal(sent.outcome?.status, 'accepted', JSON.stringify(sent));
      const { approval, events } = await s.merchant.evaluate(() => {
        const w = window as unknown as { __approval: any; __transferEngine: any };
        return { approval: w.__approval, events: w.__transferEngine.trace.export().events };
      });
      // 4. The approval named the courier origin, and the courier network was fetched only after it.
      assert.equal(approval.requested.recipientOrigin, origins.courier);
      const networkFiles = merchantRequests.filter(
        (request) => new URL(request.url).origin === origins.courier && /\/(agent-manifest|links|courier\.network)\.json$/.test(new URL(request.url).pathname),
      );
      assert.ok(networkFiles.length > 0, 'the merchant page fetched the courier network');
      assert.ok(networkFiles.every((request) => request.at >= approval.at), 'no courier network file before approval');
      const start = events.find((event: any) => event.kind === 'remote_call' && event.phase === 'start' && event.network === 'courier');
      const end = events.find((event: any) => event.kind === 'remote_call' && event.phase === 'end' && event.status === 'ok');
      assert.ok(start && end, 'the courier network ran');
      assert.equal(start.method, 'fetch-and-run-locally');
      // 5. The visitor key never reaches the courier origin, and the courier's own model route is never used.
      const courierRequests = allRequests.filter((request) => new URL(request.url).origin === origins.courier);
      const leaks = courierRequests.filter((request) => JSON.stringify(request.headers).includes(visitor.key) || (request.body ?? '').includes(visitor.key));
      assert.deepEqual(leaks, []);
      const courierRouter = courierRequests.filter((request) => new URL(request.url).pathname.startsWith('/api/llm') && request.at >= approval.at);
      assert.deepEqual(courierRouter, []);
      const courierAgentCalls = calls.filter((call) => JSON.stringify(call.body.messages[0]).includes('create_damage_case'));
      assert.ok(courierAgentCalls.length > 0, 'the courier network ran on the visitor router');
      assert.ok(calls.every((call) => call.authorization === `Bearer ${visitor.key}`));
      // 6. Private context: only the allowed orderReference crosses to the courier network.
      assert.deepEqual(Object.keys(start.requestPayload.sly_data), ['orderReference']);
      await s.merchant.screenshot({ path: resolve(proof, 'i4-merchant-after-transfer.png'), fullPage: true });
      record('4. Load a named network from a second origin after approval', {
        approval: { recipientOrigin: approval.requested.recipientOrigin, fields: Object.keys(approval.requested.data) },
        firstCourierFetchAfterApprovalMs: Math.min(...networkFiles.map((request) => request.at)) - approval.at,
        fetched: [...new Set(networkFiles.map((request) => request.url))],
        remoteCall: { network: start.network, peerOrigin: start.peerOrigin, method: start.method, status: end.status },
      });
      record('5. The second site never receives the visitor key', {
        requestsToCourierOrigin: courierRequests.length,
        requestsCarryingTheKey: leaks.length,
        courierModelRouteCallsAfterApproval: courierRouter.length,
        courierAgentModelCallsOnVisitorRouter: courierAgentCalls.length,
      });
      record('6. Private context reaches the peer only when allowed', {
        callerPrivateContext: ['orderReference', 'approvedFields'],
        allowRule: { agent: 'merchant_front', to_downstream: { sly_data: ['orderReference'] } },
        receivedByPeer: Object.keys(start.requestPayload.sly_data),
      });
    } finally {
      await s.context.close();
    }
  });

  await scenario('I7 an invalid network, a cycle, an over-budget request and a denied origin stop with visible errors', async () => {
    const fixtureAgent = (name: string, tools: string[] = []) => ({
      name,
      function: { description: `${name} test agent`, parameters: { type: 'object', properties: { request: { type: 'string' } }, required: ['request'] } },
      instructions: `You are ${name}.`,
      tools,
    });
    // Test sites on their own origins. Only the runtime files come from the merchant site.
    const sites: Record<string, { tools: string[]; allowedPeers: string[] }> = {
      invalid: { tools: ['missing_agent'], allowedPeers: [] },
      cycle: { tools: ['https://loop.interop.test/loop'], allowedPeers: ['https://loop.interop.test'] },
      loop: { tools: ['https://cycle.interop.test/cycle'], allowedPeers: ['https://cycle.interop.test'] },
      budget: { tools: ['https://peer.interop.test/peer'], allowedPeers: ['https://peer.interop.test'] },
      peer: { tools: [], allowedPeers: [] },
      denied: { tools: ['https://elsewhere.interop.test/elsewhere'], allowedPeers: [] },
    };
    const runtimeFiles = new Map<string, string>();
    const contacted: string[] = [];
    const context = await browser.newContext();
    const json = (body: unknown) => ({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    await context.route('https://*.interop.test/**', async (route: Route) => {
      const target = new URL(route.request().url());
      const name = target.hostname.split('.')[0];
      contacted.push(target.hostname);
      const site = sites[name];
      if (!site) return route.fulfill({ status: 404, body: '' });
      if (target.pathname === '/') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Interop check</title><main></main>' });
      if (target.pathname.startsWith('/runtime/')) {
        if (!runtimeFiles.has(target.pathname)) runtimeFiles.set(target.pathname, await (await fetch(origins.merchant + target.pathname)).text());
        return route.fulfill({ status: 200, contentType: 'text/javascript', body: runtimeFiles.get(target.pathname) });
      }
      if (target.pathname === '/agent-manifest.json')
        return route.fulfill(
          json({
            name,
            networks: [{ name, front_man: `${name}_front`, hocon: `./${name}.network.json` }],
            llm_router: { base_url: `${target.origin}/api/llm`, publisher_funded: true, mock: false },
            allowed_peers: site.allowedPeers,
          }),
        );
      if (target.pathname === `/${name}.network.json`) return route.fulfill(json({ max_steps: 4, tools: [fixtureAgent(`${name}_front`, site.tools)] }));
      if (target.pathname === '/links.json') return route.fulfill(json({ version: 1, networks: {} }));
      if (target.pathname === '/api/llm/chat/completions') {
        // Each front agent calls its one tool; the budget agent calls its peer four times at once.
        const body = route.request().postDataJSON();
        const results = body.messages.filter((message: { role: string }) => message.role === 'tool').map((message: { content: string }) => message.content);
        const tool = body.tools?.[0]?.function.name;
        const copies = body.messages[0].content.includes('You are budget_front') ? 4 : 1;
        const delta =
          tool && !results.length
            ? { tool_calls: Array.from({ length: copies }, (_, index) => ({ index, id: `call-${index}`, type: 'function', function: { name: tool, arguments: JSON.stringify({ request: 'Run the test request.' }) } })) }
            : { content: results.length ? `Results: ${results.join(' | ')}` : 'Done.' };
        return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' }, body: sse(delta) });
      }
      return route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' });
    });
    const run = async (name: string, decision: 'allow' | 'decline' = 'allow') => {
      const page = await context.newPage();
      await page.goto(`https://${name}.interop.test/`);
      const outcome = await page.evaluate(async (choice) => {
        const { Engine } = await import('/runtime/engine.js');
        const engine = new Engine({ originUrl: location.origin, byokKey: 'server-openrouter', routerOverride: `${location.origin}/api/llm`, modelOverride: 'interop-fixture' });
        const consents: Array<{ kind: string; peerOrigin: string }> = [];
        engine.onConsent = async (info: { kind: string; peerOrigin: string }) => (consents.push({ kind: info.kind, peerOrigin: info.peerOrigin }), choice);
        let text = '';
        let error = '';
        try {
          text = (await engine.runTurn('Run the test request.')).text;
        } catch (caught) {
          error = caught instanceof Error ? caught.message : String(caught);
        }
        const notes = engine.trace
          .export()
          .events.filter(
            (event: { kind: string; phase?: string; status?: string }) =>
              ['composition_limit', 'composition_skip', 'consent'].includes(event.kind) || (event.phase === 'end' && event.status === 'error'),
          )
          .map((event: Record<string, unknown>) => ({ kind: event.kind, target: event.target, reason: event.reason, error: event.error, decision: event.decision }));
        // Show the outcome and every limit the runtime applied, as a person would see them.
        const limits = notes.filter((note: { reason?: unknown }) => note.reason).map((note: { kind: unknown; target?: unknown; reason: unknown }) => `${note.kind}: ${note.target ?? ''} ${note.reason}`);
        const panel = document.createElement('pre');
        panel.setAttribute('role', error ? 'alert' : 'status');
        panel.textContent = [location.host, error ? `Stopped: ${error}` : text, ...limits].join('\n');
        document.querySelector('main')?.append(panel);
        return { text, error, consents, notes };
      }, decision);
      await page.screenshot({ path: resolve(proof, `i7-${name}${decision === 'decline' ? '-declined' : ''}.png`) });
      await page.close();
      return outcome;
    };
    try {
      const invalid = await run('invalid');
      assert.match(invalid.error, /failed validation: Agent 'invalid_front' references missing tool 'missing_agent'/);
      // The runtime removes a tool that leads back into the call chain before the model can call it.
      const cycle = await run('cycle');
      const loopBack = cycle.notes.find((note: { kind: string; target?: string }) => note.kind === 'composition_skip' && note.target === 'https://cycle.interop.test/cycle');
      assert.equal(loopBack?.reason, 'already visited in this request');
      const budget = await run('budget');
      assert.match(budget.text, /Skipped peer/);
      assert.ok(budget.notes.some((note: { kind: string }) => note.kind === 'composition_limit'));
      const denied = await run('denied');
      assert.match(denied.error || denied.text, /not in denied's allowed_peers; refusing to contact it/);
      assert.ok(!contacted.includes('elsewhere.interop.test'), 'the denied origin is never contacted');
      const before = contacted.filter((host) => host === 'peer.interop.test').length;
      const declined = await run('budget', 'decline');
      assert.match(declined.text, /declined to contact peer\.interop\.test/);
      assert.equal(contacted.filter((host) => host === 'peer.interop.test').length, before, 'a declined peer is never contacted');
      record('7. Stop an invalid network, a cycle, an over-budget request and a denied origin', {
        invalidNetwork: invalid.error,
        compositionCycle: loopBack,
        overBudget: { text: budget.text, notes: budget.notes.filter((note: { kind: string }) => note.kind === 'composition_limit') },
        deniedOrigin: denied.error || denied.text,
        declinedConsent: declined.text,
        screenshots: ['i7-invalid.png', 'i7-cycle.png', 'i7-budget.png', 'i7-denied.png', 'i7-budget-declined.png'],
      });
    } finally {
      await context.close();
    }
  });
} finally {
  await browser.close();
  for (const proc of processes)
    if (proc.exitCode === null) {
      const exited = once(proc, 'exit');
      proc.kill();
      await exited;
    }
  for (const server of servers) await server.stop(true);
  await stack.close();
}
const failures = results.filter((item) => !item.passed);
console.log(`${results.length - failures.length} passed; ${failures.length} failed; evidence: ${proof}`);
if (failures.length) process.exitCode = 1;
