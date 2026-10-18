import { defineConfig, devices } from 'next/experimental/testmode/playwright'

const ci = process.env['CI'] === 'true'
const coverage = process.env['RBLOCKS_E2E_COVERAGE'] === '1'
const startCommand = coverage
  ? 'NODE_V8_COVERAGE=coverage/e2e/raw NODE_DISABLE_COMPILE_CACHE=1 node --enable-source-maps node_modules/next/dist/bin/next start --port 3100'
  : 'pnpm exec next start --port 3100'

const config = defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  globalTimeout: ci ? 10 * 60_000 : undefined,
  reporter: [
    [ci ? 'dot' : 'list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    [
      'junit',
      { outputFile: 'test-results/junit.xml', includeProjectInTestName: true },
    ],
    ...(process.env['GITHUB_ACTIONS'] === 'true' ? [['github'] as const] : []),
  ],
  use: {
    baseURL: 'http://localhost:3100',
    timezoneId: 'Europe/Berlin',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command:
      process.env['RBLOCKS_E2E_DEV'] === '1'
        ? 'pnpm exec next dev --port 3100'
        : `pnpm exec next build && ${startCommand}`,
    url: 'http://localhost:3100/healthz',
    timeout: 240_000,
    stdout: 'pipe',
    reuseExistingServer: false,
    // Node writes its coverage on exit; SIGKILL would discard it.
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    env: {
      RBLOCKS_E2E: '1',
      BLOCKS_SELF_URL: 'http://localhost:3100',
      BLOCKS_BASE_URL: 'http://backend.rblocks.test',
      BLOCKS_GRAPHQL_URL: 'http://backend.rblocks.test/api/graphql',
      BLOCKS_AUTH_URL: 'http://backend.rblocks.test/api/auth',
      BLOCKS_AUTH_ISSUER: 'http://backend.rblocks.test/api/auth',
      BLOCKS_SCHEMA_SYNC: 'off',
      BLOCKS_PREVIEW_SECRET: 'e2e-only-preview-cookie-key-not-for-production',
      BLOCKS_MCP_APP_SECRET: 'e2e-only-mcp-secret-not-for-production',
      BLOCKS_REVALIDATE_SECRET: 'e2e-only-revalidate-secret-not-for-production',
    },
  },
})

// Next's defineConfig merges projects by name; explicitly replace its three-browser defaults.
export default {
  ...config,
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
}
