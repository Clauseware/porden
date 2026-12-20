import type { NextConfig } from 'next';
// The one Porden API: the platform at its root, this organization's API under /courier.
const api = process.env.PORDEN_API_INTERNAL_ORIGIN || 'http://127.0.0.1:5300';
const backend = `${api}/courier`;
const config: NextConfig = {
  transpilePackages: ['@porden/sdk', '@porden/contracts'],
  images: {
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost', port: '4100', pathname: '/api/v1/claims/**' },
      {
        protocol: 'https',
        hostname: 'porden-merchant.vercel.app',
        pathname: '/api/v1/claims/**',
      },
    ],
  },
  // The proxied model route can wait on provider rate limits for longer than the 30 s default.
  experimental: { proxyTimeout: 120_000 },
  async redirects() {
    return [
      { source: '/claims', destination: '/desk', permanent: false },
      { source: '/claims/:id', destination: '/desk/:id', permanent: false },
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
        '/courier.network.json',
        '/actions.js',
        '/action-policy.json',
        '/action-bridge.html',
      ].map((source) => ({ source, destination: `${backend}${source}` })),
    ];
  },
};
export default config;
