import { execFile } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import { expect, test } from 'vitest'

const PACKAGE = path.resolve(import.meta.dirname, '..')

const PRINT_CACHE_HANDLER = `
  const { default: loadConfig } = require('next/dist/server/config')
  const { PHASE_DEVELOPMENT_SERVER } = require('next/constants')
  loadConfig(PHASE_DEVELOPMENT_SERVER, process.cwd(), { silent: true })
    .then((config) => process.stdout.write(config.cacheHandler))
`

test('next.config.ts loads from the package sources, as the dev scripts load it, and finds the cache handler', async () => {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      '--import',
      '../../dev-resolve-hooks.mjs',
      '--input-type=commonjs',
      '--eval',
      PRINT_CACHE_HANDLER,
    ],
    { cwd: PACKAGE },
  )
  expect(stdout).toBe(path.resolve(PACKAGE, '../next/src/cache/handler.ts'))
})
