import { storybookTest } from '@storybook/addon-vitest/vitest-plugin'
import react from '@vitejs/plugin-react-swc'
import { playwright } from '@vitest/browser-playwright'
import path from 'node:path'
import {
  type TestProjectInlineConfiguration,
  type ViteUserConfig,
  defineConfig,
} from 'vitest/config'

import { formatjsSwcPlugin } from './formatjs-plugin.js'

type Thresholds = Record<
  'lines' | 'statements' | 'functions' | 'branches',
  number
>

interface UnitProject {
  include: string[]
  environment: 'node' | 'jsdom'
  setupFiles?: string[]
  testTimeout?: number
  /** Compiles react-intl message ids, for specs that render intl components; stories always get it. */
  intl?: boolean
}

interface TestConfigOptions {
  dir: string
  thresholds: Thresholds
  unit: UnitProject
  /** Runs the package's stories headless in chromium as a second project. */
  storybook?: boolean
  resolve?: ViteUserConfig['resolve']
}

const COVERAGE_EXCLUDE = [
  '.storybook/**',
  '**/__fixtures__/**',
  '**/*.stories.*',
  '**/*.story-fixtures.*',
]

function intlReact() {
  return react({ plugins: [formatjsSwcPlugin] })
}

function ignoreResizeObserverLoop(error: { message: string }) {
  if (error.message.includes('ResizeObserver loop')) return false
}

// Coverage-instrumented stories on a 4-core CI runner routinely take several times
// their local wall time; retries keep a one-off browser stall from failing the run.
function storybookProject(dir: string): TestProjectInlineConfiguration {
  return {
    plugins: [storybookTest({ configDir: path.join(dir, '.storybook') })],
    // FIXME: addon-vitest 10.6 still loads its page handle from the vitest 4 id; without
    // this alias its viewport handling silently skips under vitest 5.
    resolve: { alias: { '@vitest/browser/context': 'vitest/browser' } },
    test: {
      name: 'storybook',
      isolate: false,
      testTimeout: 30_000,
      retry: 2,
      browser: {
        enabled: true,
        headless: true,
        instances: [{ browser: 'chromium' }],
        provider: playwright(),
      },
    },
  }
}

/** Shared vitest shape: a unit project, optionally the Storybook browser project, one coverage gate. */
export function defineTestConfig({
  dir,
  thresholds,
  unit: { intl, ...unit },
  storybook = false,
  resolve = {},
}: TestConfigOptions) {
  return defineConfig({
    resolve,
    plugins: intl || storybook ? [intlReact()] : [],
    test: {
      onUnhandledError: ignoreResizeObserverLoop,
      coverage: {
        reporter: ['text-summary', 'json', 'json-summary'],
        exclude: COVERAGE_EXCLUDE,
        thresholds,
      },
      projects: [
        { test: { name: 'unit', ...unit } },
        ...(storybook ? [storybookProject(dir)] : []),
      ],
    },
  })
}
