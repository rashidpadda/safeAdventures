import { defineConfig } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3100';
/** The same app built with sample admin data (docs/ENGINEERING_STANDARDS.md, section 2). */
const mockBaseURL = process.env.E2E_MOCK_BASE_URL ?? 'http://localhost:3101';
// Pre-installed chromium (sandbox / CI without `playwright install`).
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;

/** Admin specs that need sample data live here and run against the mock build only. */
const ADMIN_MOCK_SPECS = '**/admin-mock/**/*.spec.ts';

/** Against an external site there is a mock server only if its address is given. */
const hasMockServer = !process.env.E2E_BASE_URL || Boolean(process.env.E2E_MOCK_BASE_URL);

const widths = [
  ['mobile-320', 320, 640],
  ['mobile-360', 360, 740],
  ['mobile-390', 390, 844],
  ['tablet-1024', 1024, 768],
  ['desktop-1440', 1440, 900],
] as const;
/** Mobile boards exist at 390; every admin screen must hold at 1024 and 1440. */
const adminWidths = widths.filter(([, width]) => width >= 390);

const servers = [
  // The mock build comes first: the normal build then leaves next-env.d.ts as committed.
  {
    command: 'pnpm build && pnpm exec next start --port 3101',
    url: `${mockBaseURL}/en`,
    env: { NEXT_PUBLIC_ADMIN_DATA: 'mock', ADMIN_ALLOW_MOCK_BUILD: '1' },
    reuseExistingServer: true,
    timeout: 300_000,
  },
  {
    command: 'pnpm build && pnpm exec next start --port 3100',
    url: `${baseURL}/en`,
    reuseExistingServer: true,
    timeout: 300_000,
  },
];

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: { baseURL, trace: 'off', launchOptions: executablePath ? { executablePath } : {} },
  projects: [
    ...widths.map(([name, width, height]) => ({
      name,
      testIgnore: ADMIN_MOCK_SPECS,
      use: { browserName: 'chromium' as const, viewport: { width, height } },
    })),
    ...(hasMockServer ? adminWidths : []).map(([name, width, height]) => ({
      name: `admin-mock-${name}`,
      testMatch: ADMIN_MOCK_SPECS,
      use: {
        browserName: 'chromium' as const,
        viewport: { width, height },
        baseURL: mockBaseURL,
      },
    })),
  ],
  webServer: process.env.E2E_BASE_URL ? undefined : servers,
});
