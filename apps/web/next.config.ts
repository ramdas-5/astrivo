import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import type { NextConfig } from 'next';

// The monorepo keeps a single local environment contract at the repository
// root. Next only auto-loads apps/web/.env*, so load the root file explicitly
// without overriding values that the hosting environment already provides.
loadEnv({ path: path.resolve(process.cwd(), '../../.env.local'), override: false, quiet: true });
loadEnv({ path: path.resolve(process.cwd(), '../../.env'), override: false, quiet: true });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: [
    '@astrivo/contracts',
    '@astrivo/core',
    '@astrivo/database',
    '@astrivo/permissions',
    '@astrivo/security',
  ],
  serverExternalPackages: ['pg', 'livekit-server-sdk', 'nodemailer'],
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(self), microphone=(self), display-capture=(self), geolocation=()',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
