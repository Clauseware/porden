import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { validator } from 'hono/validator';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { cors } from 'hono/cors';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import {
  type Principal,
  PlatformSignIn,
  CreateHandoff,
  HandoffParams,
  RevisionParams,
  HandoffQuery,
  VersionCommand,
  RejectHandoff,
  ProposeRevision,
  RevisionDecision,
  FinishHandoff,
  AuthorizationQuery,
  RequestClarification,
  ResolveClarification,
  VerifyAuthorization,
  ReserveExecution,
  SettleExecution,
} from '@porden/contracts';
import { equal, type signer } from './security';
import { ApiError } from './application/errors';
import { errorResponse, notFoundResponse } from './http/error-handler';
import { rateLimit } from './http/rate-limit';
import { logRequest } from './observability/logger';
import type { PlatformConfig } from './platform-config';
import type { handoffService } from './services/handoffs';
import type { platformAuth } from './platform-auth';

const json = <T extends z.ZodType>(schema: T) => validator('json', (value) => schema.parse(value));
const params = <T extends z.ZodType>(schema: T) =>
  validator('param', (value) => schema.parse(value));
const query = <T extends z.ZodType>(schema: T) =>
  validator('query', (value) => schema.parse(value));
export function createPlatformApp(
  config: PlatformConfig,
  db: ReturnType<typeof handoffService>,
  auth: ReturnType<typeof platformAuth>,
  signing: ReturnType<typeof signer>,
) {
  const app = new Hono<{ Variables: { principal: Principal; requestId: string } }>();
  const cookie = 'porden_platform_session';
  app.use('*', async (c, next) => {
    const requestId = crypto.randomUUID();
    const startedAt = performance.now();
    c.set('requestId', requestId);
    c.header('X-Request-Id', requestId);
    c.header('Cache-Control', 'no-store');
    c.header('X-Content-Type-Options', 'nosniff');
    try {
      await next();
    } catch (cause) {
      throw cause instanceof Error ? cause : new Error('Unexpected request failure', { cause });
    } finally {
      logRequest({
        requestId,
        method: c.req.method,
        route: c.req.routePath || 'unmatched',
        status: c.res.status,
        durationMs: Math.round(performance.now() - startedAt),
      });
    }
  });
  app.onError((error, c) => {
    const result = errorResponse(error, c.get('requestId'));
    return c.json(result.body, result.status);
  });
  app.notFound((c) => c.json(notFoundResponse(c.get('requestId')), 404));
  app.use(
    '/api/v1/*',
    bodyLimit({
      maxSize: 65536,
      onError: () => {
        throw new ApiError('PAYLOAD_TOO_LARGE', 413);
      },
    }),
  );
  app.use(
    '/api/v1/*',
    cors({
      origin: (origin) => (config.allowedOrigins.includes(origin) ? origin : undefined),
      credentials: true,
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
      exposeHeaders: ['X-Request-Id'],
    }),
  );
  app.get('/health', (c) => c.json({ status: 'ok' }));
  app.get('/ready', async (c) => {
    await db.ready();
    return c.json({ status: 'ready' });
  });
  app.get('/.well-known/jwks.json', (c) => {
    c.header('Access-Control-Allow-Origin', '*');
    return c.json(signing.jwks);
  });
  // Sign-in is open to anyone: 20 attempts per client, 300 in total, per minute, across both routes.
  const signInLimit = rateLimit({ windowMs: 60_000, perClient: 20, total: 300 });
  const allowedOrigin: MiddlewareHandler = async (c, next) => {
    if (!config.allowedOrigins.includes(c.req.header('Origin') || ''))
      throw new ApiError('ORIGIN_NOT_ALLOWED', 403);
    await next();
  };
  function started(c: Context, session: Awaited<ReturnType<typeof auth.login>>) {
    setCookie(c, cookie, session.token, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: config.origin.startsWith('https:'),
      path: '/',
      maxAge: 3600,
    });
    return c.json({ principal: session.principal, csrf: session.csrf });
  }
  app.post('/api/v1/session', signInLimit, allowedOrigin, json(PlatformSignIn), async (c) => {
    const input = c.req.valid('json');
    return started(c, await auth.login(input.login, input.password));
  });
  // Demo only: one click signs in as PORDEN_DEMO_LOGIN. Without that setting the route is 404.
  app.post('/api/v1/session/demo', signInLimit, allowedOrigin, async (c) =>
    started(c, await auth.demoLogin()),
  );
  app.use('/api/v1/*', async (c, next) => {
    const origin = c.req.header('Origin');
    if (origin && !config.allowedOrigins.includes(origin))
      throw new ApiError('ORIGIN_NOT_ALLOWED', 403);
    const authorization = c.req.header('Authorization');
    if (authorization && !/^Bearer [A-Za-z0-9_-]{16,256}$/.test(authorization))
      throw new ApiError('UNAUTHORIZED_ACTION', 401);
    const bearer = Boolean(authorization),
      token = bearer ? authorization!.slice(7) : getCookie(c, cookie) || '';
    c.set('principal', await auth.authenticate(token, bearer));
    if (c.req.method !== 'GET' && !bearer) {
      if (!origin || !config.allowedOrigins.includes(origin))
        throw new ApiError('ORIGIN_NOT_ALLOWED', 403);
      if (!equal(c.req.header('X-CSRF-Token') || '', auth.csrf(token)))
        throw new ApiError('CSRF_MISMATCH', 403);
    }
    await next();
  });
  app.get('/api/v1/session', (c) =>
    c.json({ principal: c.get('principal'), csrf: auth.csrf(getCookie(c, cookie) || '') }),
  );
  app.post('/api/v1/logout', json(z.strictObject({})), async (c) => {
    if (c.get('principal').kind !== 'human') throw new ApiError('UNAUTHORIZED_ACTION', 403);
    await auth.logout(getCookie(c, cookie) || '');
    deleteCookie(c, cookie, { path: '/' });
    return c.json({ signedOut: true });
  });
  app.get('/api/v1/organizations', async (c) => c.json({ items: await db.organizations() }));
  app.get('/api/v1/handoffs', query(HandoffQuery), async (c) =>
    c.json(await db.list(c.get('principal'), c.req.valid('query'))),
  );
  app.post('/api/v1/handoffs', json(CreateHandoff), async (c) =>
    c.json(await db.create(c.get('principal'), c.req.valid('json')), 201),
  );
  app.get('/api/v1/handoffs/:id', params(HandoffParams), async (c) =>
    c.json(await db.get(c.get('principal'), c.req.valid('param').id)),
  );
  app.post('/api/v1/handoffs/:id/approve', params(HandoffParams), json(VersionCommand), async (c) =>
    c.json(await db.approve(c.get('principal'), c.req.valid('param').id, c.req.valid('json'))),
  );
  app.post('/api/v1/handoffs/:id/accept', params(HandoffParams), json(VersionCommand), async (c) =>
    c.json(await db.accept(c.get('principal'), c.req.valid('param').id, c.req.valid('json'))),
  );
  app.post('/api/v1/handoffs/:id/reject', params(HandoffParams), json(RejectHandoff), async (c) =>
    c.json(await db.accept(c.get('principal'), c.req.valid('param').id, c.req.valid('json'), true)),
  );
  app.post('/api/v1/handoffs/:id/cancel', params(HandoffParams), json(VersionCommand), async (c) =>
    c.json(await db.cancel(c.get('principal'), c.req.valid('param').id, c.req.valid('json'))),
  );
  app.post(
    '/api/v1/handoffs/:id/revisions',
    params(HandoffParams),
    json(ProposeRevision),
    async (c) =>
      c.json(
        await db.propose(c.get('principal'), c.req.valid('param').id, c.req.valid('json')),
        201,
      ),
  );
  app.post(
    '/api/v1/handoffs/:id/revisions/:revisionId/decision',
    params(RevisionParams),
    json(RevisionDecision),
    async (c) =>
      c.json(
        await db.decide(
          c.get('principal'),
          c.req.valid('param').id,
          c.req.valid('param').revisionId,
          c.req.valid('json'),
        ),
      ),
  );
  app.post('/api/v1/handoffs/:id/finish', params(HandoffParams), json(FinishHandoff), async (c) =>
    c.json(await db.finish(c.get('principal'), c.req.valid('param').id, c.req.valid('json'))),
  );
  app.get(
    '/api/v1/handoffs/:id/authorization',
    params(HandoffParams),
    query(AuthorizationQuery),
    async (c) =>
      c.json(
        await db.authorization(
          c.get('principal'),
          c.req.valid('param').id,
          c.req.valid('query').version,
        ),
      ),
  );
  app.get('/api/v1/approvals', query(z.strictObject({})), async (c) =>
    c.json(await db.pending(c.get('principal'))),
  );
  app.post(
    '/api/v1/handoffs/:id/authorization/verify',
    params(HandoffParams),
    json(VerifyAuthorization),
    async (c) =>
      c.json(
        await db.verifyAuthorization(
          c.get('principal'),
          c.req.valid('param').id,
          c.req.valid('json'),
        ),
      ),
  );
  app.post(
    '/api/v1/handoffs/:id/clarifications',
    params(HandoffParams),
    json(RequestClarification),
    async (c) =>
      c.json(
        await db.requestClarification(
          c.get('principal'),
          c.req.valid('param').id,
          c.req.valid('json'),
        ),
        201,
      ),
  );
  app.post(
    '/api/v1/handoffs/:id/clarifications/resolve',
    params(HandoffParams),
    json(ResolveClarification),
    async (c) =>
      c.json(
        await db.resolveClarification(
          c.get('principal'),
          c.req.valid('param').id,
          c.req.valid('json'),
        ),
      ),
  );
  app.post(
    '/api/v1/handoffs/:id/executions',
    params(HandoffParams),
    json(ReserveExecution),
    async (c) =>
      c.json(
        await db.reserveExecution(c.get('principal'), c.req.valid('param').id, c.req.valid('json')),
        201,
      ),
  );
  app.post(
    '/api/v1/handoffs/:id/executions/settle',
    params(HandoffParams),
    json(SettleExecution),
    async (c) =>
      c.json(
        await db.settleExecution(c.get('principal'), c.req.valid('param').id, c.req.valid('json')),
      ),
  );
  app.get('/api/v1/workflows/:id', params(HandoffParams), async (c) =>
    c.json(await db.workflow(c.get('principal'), c.req.valid('param').id)),
  );
  app.get('/api/v1/operations/:id', params(HandoffParams), async (c) =>
    c.json(await db.reconcile(c.get('principal'), c.req.valid('param').id)),
  );
  return app;
}
