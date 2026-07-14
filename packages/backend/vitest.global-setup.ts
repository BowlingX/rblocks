import dotenvx from '@dotenvx/dotenvx'
import { $ } from 'execa'

import { templateDatabaseName, withDatabaseName } from './vite-database-urls.js'

const { parsed: env } = dotenvx.config({
  path: ['.env', '.migrate.env', '.env.test'],
  override: true,
  quiet: true,
})

export async function setup() {
  const baseUrl = env?.['DATABASE_URL']
  if (!baseUrl) throw new Error('DATABASE_URL is not configured')
  const templateUrl = withDatabaseName(baseUrl, templateDatabaseName(baseUrl))

  const execOpts = {
    extendEnv: false,
    env: { ...process.env, ...env, DATABASE_URL: templateUrl },
    cwd: import.meta.dirname,
  } as const

  await $(execOpts)`graphile-migrate reset --erase`
  await $(execOpts)`graphile-migrate watch --once`
  await $(execOpts)`graphile-worker --schema-only -c ${templateUrl}`
}
