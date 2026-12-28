import { defineConfig } from '@playwright/test';

/**
 * Browser tests, run against a production build in dist-e2e/ so the committed
 * dist/ is never touched. `npm run test:e2e` builds first, then runs these.
 */
const PORT = 5179;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `npx vite preview --outDir dist-e2e --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 } } },
    {
      name: 'phone',
      testMatch: 'solvers.spec.js',
      use: { viewport: { width: 375, height: 812 }, hasTouch: true, colorScheme: 'light' },
    },
  ],
});
