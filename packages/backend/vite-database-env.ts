import type { Environment } from 'vitest/environments'

import dotenvx from '@dotenvx/dotenvx'
import { Client, Pool } from 'pg'

import {
  databaseNameOf,
  templateDatabaseName,
  withDatabaseName,
} from './vite-database-urls.js'

declare global {
  function getDbPool(): Pool
}

const { parsed: env } = dotenvx.config({
  path: ['.env', '.migrate.env', '.env.test'],
  override: true,
  quiet: true,
})

function requireEnv(key: 'DATABASE_URL' | 'ROOT_DATABASE_URL'): string {
  const value = env?.[key]
  if (!value) throw new Error(`${key} is not configured`)
  return value
}

function workerDatabaseName(): string {
  const poolId = process.env['VITEST_POOL_ID']
  if (!poolId) throw new Error('VITEST_POOL_ID is not set')
  return `${databaseNameOf(requireEnv('DATABASE_URL'))}_w${poolId}`
}

async function provisionWorkerDatabase(workerDb: string): Promise<void> {
  const baseUrl = requireEnv('DATABASE_URL')
  const owner = decodeURIComponent(new URL(baseUrl).username)
  const admin = new Client({
    connectionString: requireEnv('ROOT_DATABASE_URL'),
  })
  await admin.connect()
  try {
    await admin.query(`drop database if exists "${workerDb}" with (force)`)
    await admin.query(
      `create database "${workerDb}" template "${templateDatabaseName(baseUrl)}" owner "${owner}"`,
    )
  } finally {
    await admin.end()
  }
}

export default <Environment>{
  name: 'database',
  viteEnvironment: 'ssr',
  async setup() {
    const workerDb = workerDatabaseName()
    await provisionWorkerDatabase(workerDb)

    const workerUrl = withDatabaseName(requireEnv('DATABASE_URL'), workerDb)
    process.env['DATABASE_URL'] = workerUrl
    process.env['OWNER_DATABASE_URL'] = withDatabaseName(
      env?.['OWNER_DATABASE_URL'] ?? workerUrl,
      workerDb,
    )

    let dbPool: Pool | null = new Pool({ connectionString: workerUrl })

    globalThis.getDbPool = () => {
      if (!dbPool) throw new Error('Database pool not initialized')
      return dbPool
    }

    return {
      async teardown() {
        if (dbPool) {
          await dbPool.end()
          dbPool = null
        }
      },
    }
  },
}
