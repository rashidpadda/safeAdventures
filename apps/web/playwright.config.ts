import { defineConfig } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3100';
// Pre-installed chromium (sandbox / CI without `playwright install`).
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined;

const widths = [
  ['mobile-320', 320, 640],
  ['mobile-360', 360, 740],
  ['mobile-390', 390, 844],
  ['tablet-1024', 1024, 768],
  ['desktop-1440', 1440, 900],
] as const;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: true,
  retries: 0,
  reporter: [['list']],
  use: { baseURL, trace: 'off', launchOptions: executablePath ? { executablePath } : {} },
  projects: widths.map(([name, width, height]) => ({
    name,
    use: { browserName: 'chromium', viewport: { width, height } },
  })),
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm build && pnpm exec next start --port 3100',
        url: 'http://localhost:3100/en',
        reuseExistingServer: true,
        timeout: 300_000,
      },
});
