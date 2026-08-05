import dotenvx from '@dotenvx/dotenvx'
import { $ } from 'execa'

import {
  dropLeftoverWorkerDatabases,
  requireEnv,
  templateDatabaseName,
  withDatabaseName,
} from './vite-database-urls.js'

dotenvx.config({
  path: ['.env', '.migrate.env', '.env.test'],
  override: true,
  quiet: true,
})

export async function setup() {
  const baseUrl = requireEnv('DATABASE_URL')
  const templateUrl = withDatabaseName(baseUrl, templateDatabaseName(baseUrl))

  await dropLeftoverWorkerDatabases(baseUrl)

  const execOpts = {
    env: { DATABASE_URL: templateUrl },
    cwd: import.meta.dirname,
  } as const

  await $(execOpts)`graphile-migrate reset --erase`
  await $(execOpts)`graphile-migrate watch --once`
  await $(execOpts)`graphile-worker --schema-only -c ${templateUrl}`
}
