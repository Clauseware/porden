import { afterAll, describe, expect, test, spyOn } from 'bun:test';
import { DrizzleQueryError } from 'drizzle-orm';
import { ErrorResponse, errorMessages } from '@porden/contracts';
import { createHmac, generateKeyPairSync } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadConfig } from '../src/config';
import { loadPlatformConfig } from '../src/platform-config';
import { signer, verifyToken, sessionTools, hash } from '../src/security';
import { createApp } from '../src/app';
import { apiRouter } from '../src/router';
import { organizationEnv } from '../src/start';
import type { store } from '../src/db/store';
import { logger } from '../src/observability/logger';
import { signedReceiptFixture, invalidReceiptFixture } from '@porden/sdk/fixtures';

const directory = resolve(`tmp/unit-${crypto.randomUUID()}`);
mkdirSync(directory, { recursive: true });
const keyPath = resolve(directory, 'key.pem');
writeFileSync(
  keyPath,
  generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).privateKey.export({
    type: 'pkcs8',
    format: 'pem',
  }),
);
const env = {
  ORGANIZATION_ROLE: 'merchant',
  PUBLIC_ORIGIN: 'http://localhost:4100',
  PEER_ORIGIN: 'http://localhost:4200',
  DATABASE_URL: 'postgres://localhost/test',
  SESSION_SECRET: 's'.repeat(32),
  PARTNER_SECRET: 'p'.repeat(32),
  SIGNING_KEY_PATH: keyPath,
  FALLBACK_LLM_BASE_URL: 'https://api.groq.com/openai/v1',
  FALLBACK_LLM_API_KEY: 'unit-groq-key',
  FALLBACK_LLM_MODEL: 'unit/groq-model',
};
const config = loadConfig(env),
  signing = signer(config);
afterAll(() => rmSync(directory, { recursive: true, force: true }));
const keyFetch = async () => Response.json(signedReceiptFixture.jwks);

test('signed receipt fixture verifies, tampering and algorithm substitution fail', async () => {
  expect(
    await verifyToken(
      signedReceiptFixture.token,
      'https://courier.example',
      'porden-receipt+jwt',
      keyFetch,
    ),
  ).toEqual(signedReceiptFixture.claims);
  await expect(
    verifyToken(invalidReceiptFixture, 'https://courier.example', 'porden-receipt+jwt', keyFetch),
  ).rejects.toThrow('SIGNATURE_INVALID');
  await expect(
    verifyToken(
      signedReceiptFixture.token,
      'https://courier.example',
      'porden-approval+jwt',
      keyFetch,
    ),
  ).rejects.toThrow();
});
test('sessions expire and cannot be forged; canonical hashes ignore object key order', () => {
  const tools = sessionTools(config),
    token = tools.issue();
  expect(tools.valid(token)).toBe(true);
  expect(tools.valid(token + 'x')).toBe(false);
  expect(tools.valid('garbage')).toBe(false);
  const expired = Buffer.from(
    JSON.stringify({ user: 'demo-user', exp: Date.now() - 1000 }),
  ).toString('base64url');
  const mac = createHmac('sha256', config.sessionSecret).update(expired).digest('base64url');
  expect(tools.valid(`${expired}.${mac}`)).toBe(false);
  expect(hash({ b: 2, a: 1 })).toBe(hash({ a: 1, b: 2 }));
});
test('the signing key comes from exactly one of a PEM file or base64 PEM text', () => {
  const keyPemBase64 = readFileSync(keyPath).toString('base64');
  const fromText = loadConfig({
    ...env,
    SIGNING_KEY_PATH: undefined,
    SIGNING_KEY_BASE64: keyPemBase64,
  });
  expect(signer(fromText).jwk).toEqual(signing.jwk);
  expect(() => loadConfig({ ...env, SIGNING_KEY_BASE64: keyPemBase64 })).toThrow(
    'Set exactly one of SIGNING_KEY_BASE64 or SIGNING_KEY_PATH',
  );
  expect(() => loadConfig({ ...env, SIGNING_KEY_PATH: undefined })).toThrow(
    'Set exactly one of SIGNING_KEY_BASE64 or SIGNING_KEY_PATH',
  );
  expect(() =>
    signer(loadConfig({ ...env, SIGNING_KEY_PATH: undefined, SIGNING_KEY_BASE64: 'bm90IGEga2V5' })),
  ).toThrow();
  const platformEnv = {
    PORDEN_DATABASE_URL: 'postgres://localhost/platform',
    PORDEN_PUBLIC_ORIGIN: 'http://localhost:4000',
    PORDEN_ALLOWED_ORIGINS: 'http://localhost:4000',
    PORDEN_SESSION_SECRET: 's'.repeat(32),
  };
  expect(
    signer(loadPlatformConfig({ ...platformEnv, PORDEN_SIGNING_KEY_BASE64: keyPemBase64 })).jwk.x,
  ).toBe(signing.jwk.x);
  expect(() => loadPlatformConfig(platformEnv)).toThrow(
    'Set exactly one of PORDEN_SIGNING_KEY_BASE64 or PORDEN_SIGNING_KEY_PATH',
  );
});

test('configuration rejects shared origins and SQLite', () => {
  expect(() => loadConfig({ ...env, PEER_ORIGIN: env.PUBLIC_ORIGIN })).toThrow();
  expect(() => loadConfig({ ...env, DATABASE_URL: 'sqlite:test' })).toThrow();
});
test('each organization reads its own prefixed settings and the shared ones', () => {
  const combined = {
    PARTNER_SECRET: 'p'.repeat(32),
    FALLBACK_LLM_BASE_URL: 'https://api.groq.com/openai/v1',
    FALLBACK_LLM_API_KEY: 'unit-groq-key',
    FALLBACK_LLM_MODEL: 'unit/groq-model',
    DATABASE_URL: 'postgres://localhost/unprefixed',
    MERCHANT_PUBLIC_ORIGIN: 'http://localhost:4100',
    MERCHANT_DATABASE_URL: 'postgres://localhost/merchant',
    MERCHANT_SESSION_SECRET: 'm'.repeat(32),
    MERCHANT_SIGNING_KEY_PATH: keyPath,
    MERCHANT_PORDEN_ORGANIZATION_ID: crypto.randomUUID(),
    COURIER_PUBLIC_ORIGIN: 'http://localhost:4200',
    COURIER_PORDEN_ORGANIZATION_ID: crypto.randomUUID(),
  };
  const merchant = organizationEnv(combined, 'merchant');
  expect(merchant).toMatchObject({
    ORGANIZATION_ROLE: 'merchant',
    PUBLIC_ORIGIN: 'http://localhost:4100',
    PEER_ORIGIN: 'http://localhost:4200',
    DATABASE_URL: 'postgres://localhost/merchant',
    PARTNER_SECRET: combined.PARTNER_SECRET,
    PORDEN_ORGANIZATION_ID: combined.MERCHANT_PORDEN_ORGANIZATION_ID,
    PORDEN_PEER_ORGANIZATION_ID: combined.COURIER_PORDEN_ORGANIZATION_ID,
  });
  expect(
    loadConfig({
      ...merchant,
      PORDEN_ORGANIZATION_ID: undefined,
      PORDEN_PEER_ORGANIZATION_ID: undefined,
    }).sessionSecret,
  ).toBe('m'.repeat(32));
  // An unprefixed organization setting is never used, so the two cannot share a database.
  expect(organizationEnv(combined, 'courier').DATABASE_URL).toBeUndefined();
  expect(organizationEnv(combined, 'courier').PEER_ORIGIN).toBe('http://localhost:4100');
});
test('the API router sends prefixed paths to each organization without the prefix', async () => {
  const echo = (name: string) => async (request: Request) => {
    const url = new URL(request.url);
    return Response.json({ name, path: url.pathname + url.search, body: await request.text() });
  };
  const route = apiRouter(echo('platform'), {
    merchant: echo('merchant'),
    courier: echo('courier'),
  });
  const call = async (path: string, init?: RequestInit) =>
    (await route(new Request(`http://api.test${path}`, init))).json();
  expect(await call('/api/v1/session')).toMatchObject({
    name: 'platform',
    path: '/api/v1/session',
  });
  expect(await call('/merchant/api/claims?page=2')).toMatchObject({
    name: 'merchant',
    path: '/api/claims?page=2',
  });
  expect(await call('/courier')).toMatchObject({ name: 'courier', path: '/' });
  expect(await call('/merchants')).toMatchObject({ name: 'platform', path: '/merchants' });
  expect(await call('/courier/api/v1/cases', { method: 'POST', body: 'case' })).toEqual({
    name: 'courier',
    path: '/api/v1/cases',
    body: 'case',
  });
});
describe('HTTP trust boundary', () => {
  const db = { ready: async () => {} } as ReturnType<typeof store>;
  const app = createApp(config, db, signing);
  test('a session starts only from the first-party origin', async () => {
    const input = { method: 'POST' };
    expect((await app.request('/api/v1/session', input)).status).toBe(403);
    const response = await app.request('/api/v1/session', {
      ...input,
      headers: { Origin: config.origin },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  });
  test('authenticated writes enforce exact origin and CSRF before database calls', async () => {
    const tools = sessionTools(config),
      token = tools.issue();
    const headers = {
      Cookie: `porden_merchant_session=${token}`,
      'Content-Type': 'application/json',
      Origin: config.origin,
    };
    expect(
      (await app.request('/api/v1/transfers', { method: 'POST', headers, body: '{}' })).status,
    ).toBe(403);
    expect(
      (
        await app.request('/api/v1/transfers', {
          method: 'POST',
          headers: {
            ...headers,
            'X-CSRF-Token': tools.csrf(token),
            Origin: 'https://evil.example',
          },
          body: '{}',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request('/api/v1/transfers', {
          method: 'POST',
          headers: { ...headers, 'X-CSRF-Token': tools.csrf(token) },
          body: '{}',
        })
      ).status,
    ).toBe(400);
  });
  test('JWKS is public but session, transfer and partner lookups are protected', async () => {
    expect((await app.request('/.well-known/jwks.json')).status).toBe(200);
    expect((await app.request('/api/v1/session')).status).toBe(401);
    const courier = createApp({ ...config, role: 'courier' }, db, signing);
    expect((await courier.request('/api/v1/cases/by-request/anything')).status).toBe(401);
  });
  test('runtime assets are allowlisted; discovery uses configured business origins', async () => {
    expect((await app.request('/runtime/package.json')).status).toBe(404);
    const manifest = await (await app.request('/agent-manifest.json')).json();
    expect(manifest.allowed_peers).toEqual([config.peerOrigin]);
    expect((await app.request('/runtime/engine.js')).headers.get('content-type')).toContain(
      'javascript',
    );
  });
  test('provider network failures return a stable 502 response without leaking credentials', async () => {
    const configured = { ...config, openrouterKey: 'unit-test-private-key', model: 'test' };
    const unavailable = createApp(configured, db, signing, async () => {
      throw new TypeError('Connection refused');
    });
    const tools = sessionTools(configured),
      token = tools.issue();
    const response = await unavailable.request('/api/llm/chat/completions', {
      method: 'POST',
      headers: {
        Origin: config.origin,
        Cookie: `porden_merchant_session=${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ model: 'test', messages: [] }),
    });
    expect(response.status).toBe(502);
    const payload = ErrorResponse.parse(await response.json());
    expect(payload.error).toMatchObject({
      code: 'PROVIDER_CONNECTION_FAILED',
      message: errorMessages.PROVIDER_CONNECTION_FAILED,
    });
    expect(payload.error.requestId).toBe(response.headers.get('X-Request-Id') || undefined);
  });
  test('receiver checks signed consent payload, audience and expiry before attempting a case write', async () => {
    const courierConfig = {
      ...config,
      role: 'courier' as const,
      origin: config.peerOrigin,
      peerOrigin: config.origin,
    };
    const courier = createApp(courierConfig, db, signing, async () =>
      Response.json({ keys: [signing.jwk] }),
    );
    const tools = sessionTools(courierConfig),
      token = tools.issue();
    const headers = {
      Origin: courierConfig.origin,
      'Content-Type': 'application/json',
      Cookie: `porden_courier_session=${token}`,
      'X-CSRF-Token': tools.csrf(token),
    };
    const data = { orderReference: 'DEMO-1042', damageDescription: 'Damaged parcel' };
    const transferId = crypto.randomUUID();
    const claims = {
      issuer: config.origin,
      audience: courierConfig.origin,
      transferId,
      subject: 'demo-user',
      caseType: 'delivery_damage',
      payloadSha256: hash(data),
      approvedFields: Object.keys(data),
      expiresAt: Date.now() + 60000,
    };
    for (const changed of [
      { expiresAt: Date.now() - 1 },
      { audience: 'https://evil.example' },
      { payloadSha256: 'a'.repeat(64) },
    ]) {
      const approval = signing.sign({ ...claims, ...changed }, 'porden-approval+jwt');
      const response = await courier.request('/api/v1/cases', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          transferId,
          caseType: 'delivery_damage',
          data,
          approval,
          requestId: 'official:1',
        }),
      });
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe('CONSENT_SCOPE_MISMATCH');
    }
  });
});

describe('consistent failure boundaries', () => {
  const db = { ready: async () => {} } as ReturnType<typeof store>;
  const tools = sessionTools(config),
    token = tools.issue();
  const headers = {
    Origin: config.origin,
    Cookie: `porden_merchant_session=${token}`,
    'Content-Type': 'application/json',
    'X-CSRF-Token': tools.csrf(token),
  };
  async function check(response: Response, code: string, status: number) {
    expect(response.status).toBe(status);
    const payload = ErrorResponse.parse(await response.json());
    expect(payload.error.code).toBe(code);
    expect(payload.error.message).toBe(errorMessages[code]);
    expect(payload.error.requestId).toBe(response.headers.get('X-Request-Id') || undefined);
    expect(JSON.stringify(payload)).not.toContain('private-secret');
    return payload;
  }
  async function provider(fetcher: Parameters<typeof createApp>[3]) {
    return createApp(
      { ...config, openrouterKey: 'private-secret', model: 'test' },
      db,
      signing,
      fetcher,
    ).request('/api/llm/chat/completions', {
      method: 'POST',
      headers,
      body: JSON.stringify({ model: 'test', messages: [] }),
    });
  }
  test('malformed JSON, validation, missing route, body limit and readiness use the same envelope', async () => {
    const app = createApp(config, db, signing);
    await check(
      await app.request('/api/v1/receipts/verify', { method: 'POST', headers, body: '{' }),
      'INVALID_INPUT',
      400,
    );
    await check(
      await app.request('/api/v1/receipts/verify', { method: 'POST', headers, body: '{}' }),
      'INVALID_INPUT',
      400,
    );
    await check(await app.request('/missing'), 'NOT_FOUND', 404);
    await check(
      await app.request('/api/v1/session', { method: 'POST', headers, body: 'x'.repeat(65537) }),
      'PAYLOAD_TOO_LARGE',
      413,
    );
    const notReady = createApp(
      config,
      {
        ...db,
        ready: async () => {
          throw Error('private-secret');
        },
      },
      signing,
    );
    await check(await notReady.request('/ready'), 'NOT_READY', 503);
  });
  test('nested system codes are recorded without secrets or query bodies', async () => {
    const logs = spyOn(logger, 'error').mockImplementation(() => {});
    try {
      const cause = Object.assign(new Error('private-secret'), { code: 'EACCES' });
      await check(
        await provider(async () => {
          throw new TypeError('private-secret', { cause });
        }),
        'PROVIDER_CONNECTION_FAILED',
        502,
      );
      expect(logs.mock.calls.some((call) => JSON.stringify(call).includes('EACCES'))).toBe(true);
      expect(JSON.stringify(logs.mock.calls)).not.toContain('private-secret');
    } finally {
      logs.mockRestore();
    }
  });
  test('provider timeout and HTTP failures are classified without returning upstream bodies', async () => {
    await check(
      await provider(async () => {
        throw new DOMException('private-secret', 'TimeoutError');
      }),
      'PROVIDER_TIMEOUT',
      504,
    );
    for (const [upstream, code, status] of [
      [400, 'PROVIDER_REQUEST_REJECTED', 502],
      [401, 'PROVIDER_AUTHENTICATION_FAILED', 502],
      [403, 'PROVIDER_AUTHENTICATION_FAILED', 502],
      [404, 'PROVIDER_MODEL_UNAVAILABLE', 502],
      [429, 'PROVIDER_RATE_LIMITED', 429],
      [500, 'PROVIDER_UNAVAILABLE', 502],
    ] as const)
      await check(
        // A long Retry-After keeps the 429 case from waiting on the fallback provider.
        await provider(
          async () =>
            new Response('private-secret', {
              status: upstream,
              headers: { 'Retry-After': '300' },
            }),
        ),
        code,
        status,
      );
    const freeAllowance = await provider(
      async () => new Response('private-secret', { status: 402 }),
    );
    expect(freeAllowance.status).toBe(200);
    expect((await freeAllowance.json()).choices[0].message.content).toContain(
      'Enter your own provider key',
    );
  });
  test('unexpected exceptions, non-Error throws, database failures and conflicts are contained', async () => {
    const id = crypto.randomUUID();
    for (const [cause, code, status] of [
      [new Error('private-secret'), 'INTERNAL_ERROR', 500],
      ['private-secret', 'INTERNAL_ERROR', 500],
      [
        new DrizzleQueryError(
          'private-secret',
          [],
          Object.assign(new Error('private-secret'), { errno: '08006' }),
        ),
        'DATABASE_UNAVAILABLE',
        503,
      ],
      [
        new DrizzleQueryError(
          'private-secret',
          [],
          Object.assign(new Error('private-secret'), { errno: '23505' }),
        ),
        'REQUEST_CONFLICT',
        409,
      ],
    ] as const) {
      const failing = {
        ...db,
        getDraft: async () => {
          throw cause;
        },
      };
      const app = createApp(config, failing, signing);
      await check(await app.request(`/api/v1/transfers/${id}`, { headers }), code, status);
    }
  });
  test('courier lookup transport and invalid-response errors remain explicit', async () => {
    const id = crypto.randomUUID();
    const unknown = {
      id,
      recipientOrigin: config.peerOrigin,
      caseType: 'delivery_damage' as const,
      data: { orderReference: 'DEMO-1042' as const, damageDescription: 'Synthetic parcel damage' },
      status: 'unknown' as const,
      approvedFields: [],
      receipt: null,
      createdAt: new Date().toISOString(),
    };
    for (const fetcher of [
      async () => {
        throw Error('private-secret');
      },
      async () => new Response('<html>private-secret</html>'),
    ]) {
      const app = createApp(config, { ...db, getDraft: async () => unknown }, signing, fetcher);
      await check(
        await app.request(`/api/v1/transfers/${id}/reconcile`, {
          method: 'POST',
          headers,
          body: '{}',
        }),
        'RECIPIENT_UNAVAILABLE',
        502,
      );
    }
  });
  test('an interrupted provider stream rejects with a safe message rather than returning truncated success', async () => {
    const response = await provider(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.error(Error('private-secret'));
            },
          }),
        ),
    );
    await expect(response.text()).rejects.toThrow(errorMessages.PROVIDER_UNAVAILABLE);
  });
});

describe('fallback provider for the model route', () => {
  const db = { ready: async () => {} } as ReturnType<typeof store>;
  const fallbackConfig = loadConfig({
    ...env,
    OPENROUTER_API_KEY: 'openrouter-private-key',
    OPENROUTER_MODEL: 'primary/model:free',
    FALLBACK_LLM_BASE_URL: 'https://api.groq.com/openai/v1',
    FALLBACK_LLM_API_KEY: 'groq-private-key',
    FALLBACK_LLM_MODEL: 'openai/gpt-oss-120b',
  });
  const tools = sessionTools(fallbackConfig),
    token = tools.issue();
  // A mid-session turn: history with a completed tool call whose result must survive the switch.
  const turn = {
    model: 'primary/model:free',
    stream: true,
    messages: [
      { role: 'user', content: 'Check order DEMO-1042' },
      {
        role: 'assistant',
        content: '',
        tool_calls: [
          {
            id: 'tool_0_or-abc',
            type: 'function',
            function: { name: 'get_order', arguments: '{"ref":"DEMO-1042"}' },
          },
        ],
      },
      { role: 'tool', tool_call_id: 'tool_0_or-abc', content: '{"status":"delivered"}' },
    ],
    tools: [
      {
        type: 'function',
        function: { name: 'get_order', parameters: { type: 'object', properties: {} } },
      },
    ],
    tool_choice: 'auto',
  };
  const sse = (text: string) =>
    new Response(`data: {"choices":[{"delta":{"content":"${text}"}}]}\n\ndata: [DONE]\n\n`, {
      headers: { 'Content-Type': 'text/event-stream' },
    });
  type Call = { host: string; body: Record<string, unknown>; auth: string };
  function route(
    primary: () => Promise<Response>,
    groq: () => Promise<Response> = async () => sse('groq'),
  ) {
    const calls: Call[] = [];
    const app = createApp(fallbackConfig, db, signing, async (input, init) => {
      const host = new URL(String(input)).host;
      calls.push({
        host,
        body: JSON.parse(String(init?.body)),
        auth: new Headers(init?.headers).get('Authorization') || '',
      });
      return host === 'openrouter.ai' ? primary() : groq();
    });
    const send = (signal?: AbortSignal) =>
      app.request('/api/llm/chat/completions', {
        method: 'POST',
        signal,
        headers: {
          Origin: fallbackConfig.origin,
          Cookie: `porden_merchant_session=${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(turn),
      });
    return { calls, send };
  }

  test('the fallback base URL, key and model are required configuration', () => {
    for (const name of ['FALLBACK_LLM_BASE_URL', 'FALLBACK_LLM_API_KEY', 'FALLBACK_LLM_MODEL'])
      expect(() => loadConfig({ ...env, [name]: '' })).toThrow(`${name} is required`);
    // The key goes to this URL, so only a plain https URL is accepted.
    for (const url of [
      'http://api.groq.com/openai/v1',
      'https://user:pw@api.groq.com/v1',
      'not a url',
    ])
      expect(() => loadConfig({ ...env, FALLBACK_LLM_BASE_URL: url })).toThrow(
        'FALLBACK_LLM_BASE_URL must be a plain https URL',
      );
    // Any OpenAI-compatible base URL works; a trailing slash is ignored.
    expect(
      loadConfig({
        ...env,
        FALLBACK_LLM_BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
      }).fallback,
    ).toMatchObject({
      name: 'generativelanguage.googleapis.com',
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
    });
  });

  test('rate limits, transient errors and network failures switch to Groq with the turn intact', async () => {
    for (const primary of [
      async () => new Response('busy', { status: 429 }),
      async () => new Response('down', { status: 503 }),
      async () => {
        throw new TypeError('Connection refused');
      },
    ]) {
      const logs = spyOn(logger, 'warn').mockImplementation(() => {});
      try {
        const { calls, send } = route(primary);
        const response = await send();
        expect(response.status).toBe(200);
        expect(await response.text()).toContain('groq');
        expect(calls.map((call) => call.host)).toEqual(['openrouter.ai', 'api.groq.com']);
        // Same history, tools, tool call IDs and tool results; only the model changes.
        expect(calls[1].body).toEqual({ ...turn, model: 'openai/gpt-oss-120b' });
        expect(calls[0].auth).toBe('Bearer openrouter-private-key');
        expect(calls[1].auth).toBe('Bearer groq-private-key');
        const logged = JSON.stringify(logs.mock.calls);
        expect(logged).toContain('llm.provider_fallback');
        expect(logged).toContain('primary/model:free');
        expect(logged).toContain('openai/gpt-oss-120b');
        expect(logged).not.toContain('private-key');
      } finally {
        logs.mockRestore();
      }
    }
  });

  test('request and credential errors do not switch providers', async () => {
    for (const [status, code] of [
      [400, 'PROVIDER_REQUEST_REJECTED'],
      [401, 'PROVIDER_AUTHENTICATION_FAILED'],
      [404, 'PROVIDER_MODEL_UNAVAILABLE'],
    ] as const) {
      const { calls, send } = route(async () => new Response('x', { status }));
      const response = await send();
      expect((await response.json()).error.code).toBe(code);
      expect(calls.map((call) => call.host)).toEqual(['openrouter.ai']);
    }
  });

  test('a stream that already started is never replayed on Groq', async () => {
    const { calls, send } = route(
      async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('data: {"choices":[]}\n\n'));
              controller.error(Error('reset'));
            },
          }),
        ),
    );
    const response = await send();
    await expect(response.text()).rejects.toThrow(errorMessages.PROVIDER_UNAVAILABLE);
    expect(calls.map((call) => call.host)).toEqual(['openrouter.ai']);
  });

  test('a departed client gets no fallback request', async () => {
    const controller = new AbortController();
    const { calls, send } = route(async () => {
      controller.abort();
      throw new DOMException('aborted', 'AbortError');
    });
    expect((await send(controller.signal)).status).toBe(504);
    expect(calls.map((call) => call.host)).toEqual(['openrouter.ai']);
  });

  test('rate-limited providers are rested until Retry-After instead of being hammered', async () => {
    const logs = spyOn(logger, 'warn').mockImplementation(() => {});
    try {
      const limited = (retryAfter: string) => async () =>
        new Response('busy', { status: 429, headers: { 'Retry-After': retryAfter } });
      // OpenRouter limited: the next turn goes straight to Groq.
      const primaryOnly = route(limited('30'));
      await (await primaryOnly.send()).text();
      await (await primaryOnly.send()).text();
      expect(primaryOnly.calls.map((call) => call.host)).toEqual([
        'openrouter.ai',
        'api.groq.com',
        'api.groq.com',
      ]);
      // Groq limited beyond the wait bound (for example its daily quota): a clear rate-limit error,
      // and no upstream calls while both rest.
      const both = route(limited('30'), limited('120'));
      const first = await both.send();
      expect(first.status).toBe(429);
      expect((await first.json()).error.code).toBe('PROVIDER_RATE_LIMITED');
      const second = await both.send();
      expect(second.status).toBe(429);
      expect((await second.json()).error.code).toBe('PROVIDER_RATE_LIMITED');
      expect(both.calls.map((call) => call.host)).toEqual(['openrouter.ai', 'api.groq.com']);
    } finally {
      logs.mockRestore();
    }
  });

  test('Groq Retry-After waits repeat within the total wait budget, then fail fast', async () => {
    const logs = spyOn(logger, 'warn').mockImplementation(() => {});
    try {
      const limited = (retryAfter: string) =>
        new Response('tpm', { status: 429, headers: { 'Retry-After': retryAfter } });
      let groqCalls = 0;
      const { calls, send } = route(
        async () => new Response('busy', { status: 503 }),
        async () => ((groqCalls += 1) < 3 ? limited('1') : sse('groq')),
      );
      const started = Date.now();
      const response = await send();
      expect(response.status).toBe(200);
      expect(await response.text()).toContain('groq');
      expect(Date.now() - started).toBeGreaterThanOrEqual(1900);
      expect(calls.map((call) => call.host)).toEqual([
        'openrouter.ai',
        'api.groq.com',
        'api.groq.com',
        'api.groq.com',
      ]);
      expect(calls[2].body).toEqual(calls[1].body);
      expect(calls[3].body).toEqual(calls[1].body);
      expect(JSON.stringify(logs.mock.calls)).toContain('llm.provider_rate_limit_wait');
      // A Retry-After that would take the total wait past 60 s is reported, not waited out.
      let budgetCalls = 0;
      const exhausted = route(
        async () => new Response('busy', { status: 503 }),
        async () => ((budgetCalls += 1) === 1 ? limited('1') : limited('60')),
      );
      const failed = await exhausted.send();
      expect(failed.status).toBe(429);
      expect((await failed.json()).error.code).toBe('PROVIDER_RATE_LIMITED');
      expect(exhausted.calls.map((call) => call.host)).toEqual([
        'openrouter.ai',
        'api.groq.com',
        'api.groq.com',
      ]);
    } finally {
      logs.mockRestore();
    }
  });
});
