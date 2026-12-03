import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'html',
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL },
    },
  ],
  webServer: {
    command: 'pnpm start --port 3100',
    url: 'http://localhost:3100/fr',
    reuseExistingServer:
      !process.env.CI &&
      process.env.BACKOFFICE_E2E !== 'true' &&
      process.env.WORKSPACE_ONBOARDING_ENABLED !== 'true',
  },
})
