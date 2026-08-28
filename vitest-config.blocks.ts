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
  /** Compiles react-intl message ids, for specs that render intl components. */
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

function unitProject({
  intl,
  ...test
}: UnitProject): TestProjectInlineConfiguration {
  return {
    extends: true,
    plugins: intl ? [intlReact()] : [],
    test: { name: 'unit', ...test },
  }
}

// Coverage-instrumented stories on a 4-core CI runner routinely take several times
// their local wall time; retries keep a one-off browser stall from failing the run.
function storybookProject(dir: string): TestProjectInlineConfiguration {
  return {
    extends: true,
    plugins: [
      storybookTest({ configDir: path.join(dir, '.storybook') }),
      intlReact(),
    ],
    test: {
      name: 'storybook',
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
  unit,
  storybook = false,
  resolve,
}: TestConfigOptions) {
  return defineConfig({
    ...(resolve ? { resolve } : {}),
    test: {
      onUnhandledError(error) {
        if (error.message.includes('ResizeObserver loop')) return false
      },
      coverage: {
        reporter: ['text-summary', 'json', 'json-summary'],
        exclude: COVERAGE_EXCLUDE,
        thresholds,
      },
      projects: [
        unitProject(unit),
        ...(storybook ? [storybookProject(dir)] : []),
      ],
    },
  })
}
