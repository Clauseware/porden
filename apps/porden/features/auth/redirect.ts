/** Where sign-in lives, and where it returns to. Shared by the proxy and the auth pages. */
export const signInPath = '/dashboard/auth/sign-in';

export function isAuthPath(pathname: string) {
  return pathname === '/dashboard/auth' || pathname.startsWith('/dashboard/auth/');
}

/**
 * The page to open after sign-in. Only same-site paths outside the sign-in pages are accepted, so a crafted
 * `next` cannot send the user to another site or back into the auth pages.
 */
export function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\'))
    return '/dashboard';
  const url = new URL(value, 'http://dashboard.invalid');
  if (url.origin !== 'http://dashboard.invalid' || isAuthPath(url.pathname)) return '/dashboard';
  return `${url.pathname}${url.search}`;
}

export function signInUrl(next: string) {
  return next === '/dashboard' ? signInPath : `${signInPath}?next=${encodeURIComponent(next)}`;
}
