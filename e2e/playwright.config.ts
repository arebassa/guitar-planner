import { defineConfig, devices } from '@playwright/test'

// Runs against the E2E stack (ADR-0048) — resolved by Docker network service
// name when executed via `docker compose run --rm e2e`.
const baseURL = process.env['BASE_URL'] ?? 'http://e2e-frontend:4200'

export default defineConfig({
  testDir: '.',
  // Refuses to run against anything but the E2E stack.
  globalSetup: './global-setup.ts',
  testMatch: '**/*.spec.ts',
  // Single E2E backend, single-user app (ADR-0001) — settings (e.g.
  // guitarProDisplay) is one shared row, not scoped per test/worker. Running
  // specs in parallel lets one test's PATCH /settings race another's, causing
  // flaky cross-test interference. Serial execution trades a little speed for
  // correctness; the suite still runs in well under a minute.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Chromium only, headless — internal single-user tool, not a multi-browser product.
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
