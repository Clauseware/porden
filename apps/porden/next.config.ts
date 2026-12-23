import type { NextConfig } from 'next';
import { createMDX } from 'fumadocs-mdx/next';

// The docs and landing site call the platform API at the root of the one Porden API.
const api = process.env.PORDEN_API_INTERNAL_ORIGIN || 'http://127.0.0.1:5300';
const config: NextConfig = {
  transpilePackages: ['@porden/sdk', '@porden/contracts'],
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${api}/api/v1/:path*` },
      { source: '/.well-known/jwks.json', destination: `${api}/.well-known/jwks.json` },
    ];
  },
};

export default createMDX()(config);
