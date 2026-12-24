import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { readFileSync } from 'fs';
import path from 'path';
import { assertMockDataAllowed } from './src/lib/admin-api/registry';

try {
  const file = readFileSync(path.resolve(__dirname, '../../.env'), 'utf8');
  for (const line of file.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
} catch {
  // The API still has its own env loader. Public defaults cover local dev.
}

assertMockDataAllowed(process.env);
const isMockBuild = process.env.NEXT_PUBLIC_ADMIN_DATA === 'mock';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The e2e mock build keeps its own folder, so it never replaces a real build.
  distDir: isMockBuild ? '.next-mock' : '.next',
  typescript: { tsconfigPath: isMockBuild ? 'tsconfig.mock.json' : 'tsconfig.json' },
  // Photos in public/images are already sized for the web. Serve them as static files:
  // the /_next/image optimizer does not run behind the Vercel services router.
  images: { unoptimized: true },
  env: {
    // Always defined, so the bundler can remove the sample data when it is empty.
    NEXT_PUBLIC_ADMIN_DATA: process.env.NEXT_PUBLIC_ADMIN_DATA ?? '',
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
    NEXT_PUBLIC_WHATSAPP_NUMBER: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '971508343662',
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '',
  },
};

export default withNextIntl(nextConfig);
