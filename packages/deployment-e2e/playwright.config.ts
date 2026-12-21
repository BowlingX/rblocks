import { defineConfig } from '@playwright/test'

const ci = process.env['CI'] === 'true'

export default defineConfig({
  testDir: './tests',
  globalSetup: './tests/support/global-setup.ts',
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 30_000 },
  reporter: [
    [ci ? 'dot' : 'list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
    ...(process.env['GITHUB_ACTIONS'] === 'true' ? [['github'] as const] : []),
  ],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
})
