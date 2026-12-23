import {
  HandoffDetail,
  HandoffMutation,
  PendingApprovals,
  PlatformSession,
} from '@porden/contracts';

const api = process.env.PORDEN_API_INTERNAL_ORIGIN || 'http://127.0.0.1:5300';

function readShopOrigin() {
  const configured = process.env.MERCHANT_PUBLIC_ORIGIN?.trim();
  if (configured) return configured;
  if (!process.env.VERCEL) return 'http://localhost:4100';
  return '';
}

function shopOrigin() {
  const origin = readShopOrigin();
  if (!origin) throw new Error('MERCHANT_PUBLIC_ORIGIN is required');
  return origin;
}

// Preview builds do not receive Production env. Fail those requests later, and keep
// a missing Production origin from shipping.
if (process.env.VERCEL_ENV === 'production' && !readShopOrigin())
  throw new Error('MERCHANT_PUBLIC_ORIGIN is required');

type Session = { cookie: string; csrf: string };

function cookieFrom(header: string | null) {
  if (!header) return '';
  const pair = header.split(';', 1)[0];
  return pair ?? '';
}

async function demoSession(): Promise<Session> {
  const response = await fetch(`${api}/api/v1/session/demo`, {
    method: 'POST',
    headers: { Origin: shopOrigin() },
    cache: 'no-store',
  });
  const body: unknown = await response.json();
  const session = PlatformSession.safeParse(body);
  const cookie = cookieFrom(response.headers.get('set-cookie'));
  if (!response.ok || !session.success || !cookie)
    throw new Error('The shop could not start the demo approver session.');
  return { cookie, csrf: session.data.csrf };
}

async function platform(path: string, init: { method?: string; body?: unknown } = {}) {
  const session = await demoSession();
  const write = init.body !== undefined;
  const response = await fetch(`${api}${path}`, {
    method: init.method ?? (write ? 'POST' : 'GET'),
    headers: {
      Origin: shopOrigin(),
      Cookie: session.cookie,
      ...(write ? { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrf } : {}),
    },
    body: write ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  });
  const body: unknown = await response.json().catch(() => null);
  return { response, body };
}

export async function listApprovals() {
  const { response, body } = await platform('/api/v1/approvals');
  const parsed = PendingApprovals.safeParse(body);
  if (!response.ok || !parsed.success)
    throw new Error('The office could not load the approval queue.');
  return parsed.data;
}

export async function getHandoff(id: string) {
  const { response, body } = await platform(`/api/v1/handoffs/${encodeURIComponent(id)}`);
  const parsed = HandoffDetail.safeParse(body);
  if (response.status === 404) return null;
  if (!response.ok || !parsed.success) throw new Error('The office could not load this claim.');
  return parsed.data;
}

export async function decideClaim(input: {
  handoffId: string;
  version: number;
  revisionId?: string;
  decision: 'approved' | 'rejected';
}) {
  const requestId = crypto.randomUUID();
  const path = input.revisionId
    ? `/api/v1/handoffs/${encodeURIComponent(input.handoffId)}/revisions/${encodeURIComponent(input.revisionId)}/decision`
    : input.decision === 'approved'
      ? `/api/v1/handoffs/${encodeURIComponent(input.handoffId)}/approve`
      : `/api/v1/handoffs/${encodeURIComponent(input.handoffId)}/cancel`;
  const body = input.revisionId
    ? { requestId, version: input.version, decision: input.decision }
    : { requestId, version: input.version };
  const result = await platform(path, { body });
  if (!result.response.ok) {
    const code =
      typeof result.body === 'object' &&
      result.body !== null &&
      'error' in result.body &&
      typeof result.body.error === 'object' &&
      result.body.error !== null &&
      'code' in result.body.error
        ? String(result.body.error.code)
        : 'REFUSED';
    return { ok: false as const, code, requestId };
  }
  const parsed = HandoffMutation.safeParse(result.body);
  if (!parsed.success) return { ok: false as const, code: 'INVALID_RESPONSE', requestId };
  return { ok: true as const, handoff: parsed.data.handoff, requestId };
}
