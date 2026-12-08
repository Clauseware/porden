// One API process: the platform API at the root, and each demo organization's API under its own
// path prefix. A prefixed request reaches its API with the prefix removed, so each API sees the
// same paths that it serves on its own.
export const organizationRoles = ['merchant', 'courier'] as const;
export type OrganizationRole = (typeof organizationRoles)[number];
type Fetch = (request: Request) => Response | Promise<Response>;

export function apiRouter(platform: Fetch, organizations: Record<OrganizationRole, Fetch>): Fetch {
  return (request) => {
    const url = new URL(request.url);
    for (const role of organizationRoles) {
      const prefix = `/${role}`;
      if (url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) continue;
      url.pathname = url.pathname.slice(prefix.length) || '/';
      return organizations[role](new Request(url, request));
    }
    return platform(request);
  };
}
