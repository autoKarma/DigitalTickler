import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCI = !!process.env.CI;
/** Visual baselines (D-190) are checked on CI, or locally with VISUAL=1. */
const checkVisuals = isCI || !!process.env.VISUAL;

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  ...(isCI ? { workers: 2 } : {}),
  // The baselines are made on CI: a missing one is written there (that run fails once) and
  // uploaded in the screenshots artifact, then committed. Elsewhere fonts differ (D-166), so they aren't compared.
  snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
  ignoreSnapshots: !checkVisuals,
  updateSnapshots: isCI ? 'missing' : 'none',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002 } },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    // Traces cost a lot of CPU; turn on per run with `--trace on` when debugging.
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      // iPhone 14 size, pixel density, touch and mobile user agent, on Chromium (D-024).
      name: 'phone',
      use: { ...devices['iPhone 14'], defaultBrowserType: 'chromium' },
    },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    // Test the production build, as users will get it.
    command: `npm run build && npm run preview -- --port ${String(PORT)} --strictPort`,
    url: `http://localhost:${String(PORT)}`,
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
