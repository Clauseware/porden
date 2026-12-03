import type { NextConfig } from 'next';
const backend = process.env.API_INTERNAL_ORIGIN || 'http://127.0.0.1:5100';
const config: NextConfig = {
  transpilePackages: ['@porden/sdk', '@porden/contracts'],
  // The proxied model route can wait on provider rate limits for longer than the 30 s default.
  experimental: { proxyTimeout: 120_000 },
  async rewrites() {
    return [
      {
        source: '/porden/v1/:path*',
        destination: `${process.env.PORDEN_API_INTERNAL_ORIGIN || 'http://127.0.0.1:5300'}/api/v1/:path*`,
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
