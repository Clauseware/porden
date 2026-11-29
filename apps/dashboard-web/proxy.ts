import { NextResponse, type NextRequest } from 'next/server';
import { isAuthPath, safeNextPath, signInPath, signInUrl } from './features/auth/redirect';

const backend = process.env.PORDEN_API_INTERNAL_ORIGIN || 'http://127.0.0.1:5300';
/** Set by the platform API on sign-in (apps/api/src/platform-app.ts). */
const sessionCookie = 'porden_platform_session';

type Session = 'signed_in' | 'signed_out' | 'unknown';

/** Asks the platform whether the session cookie is still valid. */
async function readSession(request: NextRequest): Promise<Session> {
  const token = request.cookies.get(sessionCookie)?.value;
  if (!token) return 'signed_out';
  try {
    const response = await fetch(new URL('/api/v2/session', backend), {
      headers: { cookie: `${sessionCookie}=${token}` },
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) return 'signed_in';
    if (response.status === 401) return 'signed_out';
    return 'unknown';
  } catch {
    // The platform could not be reached. The page still loads and reports the failure itself;
    // the proxy never decides a session from a missing answer.
    return 'unknown';
  }
}

/**
 * Pages need a session; /auth pages need its absence. The platform API enforces authorization
 * on every call regardless; this only keeps people on the page that fits their session.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const authPage = isAuthPath(pathname);
  const session = await readSession(request);

  if (session === 'unknown') return NextResponse.next();
  if (session === 'signed_in') {
    if (!authPage) return NextResponse.next();
    const next = safeNextPath(request.nextUrl.searchParams.get('next'));
    return NextResponse.redirect(new URL(next, request.url));
  }

  const response =
    authPage && pathname === signInPath
      ? NextResponse.next()
      : NextResponse.redirect(
          new URL(authPage ? signInPath : signInUrl(`${pathname}${search}`), request.url),
        );
  // An expired or revoked cookie is useless; drop it so the browser stops sending it.
  if (request.cookies.has(sessionCookie)) response.cookies.delete(sessionCookie);
  return response;
}

export const config = {
  // Pages only: the API, its JWKS, Next.js assets and the icon pass straight through.
  matcher: ['/((?!api/|\\.well-known/|_next/static|_next/image|icon\\.svg|favicon\\.ico).*)'],
};
