import { defineConfig } from '@playwright/test';

// Browser smoke tests against the production build. Run: npm run e2e
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    headless: true,
    trace: 'retain-on-failure',
    serviceWorkers: 'block', // the offline cache must not interfere with test runs
  },
  webServer: {
    command: 'npm run build && npx vite preview --config web/vite.config.js --port 4173 --strictPort',
    url: 'http://localhost:4173',
    env: { VITE_UPI_ID: 'test@upi' },
    reuseExistingServer: true,
    timeout: 240_000,
  },
});
