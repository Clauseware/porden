import type { NextConfig } from 'next';
// The one Porden API: the platform at its root, this organization's API under /merchant.
const api = process.env.PORDEN_API_INTERNAL_ORIGIN || 'http://127.0.0.1:5300';
const backend = `${api}/merchant`;
const config: NextConfig = {
  transpilePackages: ['@porden/sdk', '@porden/contracts'],
  // The proxied model route can wait on provider rate limits for longer than the 30 s default.
  experimental: { proxyTimeout: 120_000 },
  async redirects() {
    return [
      { source: '/help', destination: '/', permanent: false },
      { source: '/orders', destination: '/claims', permanent: false },
      { source: '/orders/:id', destination: '/claims/:id', permanent: false },
      { source: '/office', destination: '/staff', permanent: false },
      { source: '/office/receipts', destination: '/verify', permanent: false },
      { source: '/office/:id', destination: '/staff/:id', permanent: false },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/porden/v1/:path*',
        destination: `${api}/api/v1/:path*`,
      },
      ...[
        '/api/:path*',
        '/runtime/:path*',
        '/.well-known/:path*',
        '/agent-manifest.json',
        '/links.json',
        '/agent-mcp.json',
        '/merchant.network.json',
        '/actions.js',
        '/action-policy.json',
        '/action-bridge.html',
      ].map((source) => ({ source, destination: `${backend}${source}` })),
    ];
  },
};
export default config;
