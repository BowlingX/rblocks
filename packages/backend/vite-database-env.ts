import type { Client } from 'pg'
import type { Environment } from 'vitest/environments'

import { setTimeout as sleep } from 'node:timers/promises'
import { Pool } from 'pg'

import {
  databaseNameOf,
  openAdminClient,
  quoteIdent,
  requireEnv,
  templateDatabaseName,
  withDatabaseName,
} from './vite-database-urls.js'

declare global {
  function getDbPool(): Pool
}

const baseUrl = requireEnv('DATABASE_URL')
const owner = decodeURIComponent(new URL(baseUrl).username)

const OBJECT_IN_USE = '55006'
const DROP_RETRY_DELAY_MS = 100
const DROP_DRAIN_DEADLINE_MS = 30_000

// A plain drop while just-released clients are still draining raises 55006,
// and `with (force)` instead would kill them mid-close as unhandled 57P01
// errors, which fail the run even when every test passed. Retrying costs
// nothing once the backends are gone, so the deadline only has to outlast the
// slowest drain; measured 4-12s under coverage.
async function dropWhenIdle(
  admin: Client,
  workerDb: string,
  deadlineAt: number,
): Promise<void> {
  try {
    await admin.query(`drop database if exists "${quoteIdent(workerDb)}"`)
  } catch (error) {
    if ((error as { code?: string }).code !== OBJECT_IN_USE) throw error
    if (Date.now() >= deadlineAt) {
      console.warn(
        `[database-env] "${workerDb}" still had backends after ${DROP_DRAIN_DEADLINE_MS}ms; forcing the drop may surface 57P01`,
      )
      await admin.query(
        `drop database if exists "${quoteIdent(workerDb)}" with (force)`,
      )
      return
    }
    await sleep(DROP_RETRY_DELAY_MS)
    return dropWhenIdle(admin, workerDb, deadlineAt)
  }
}

async function dropWorkerDatabase(workerDb: string): Promise<void> {
  try {
    await using admin = await openAdminClient()
    await dropWhenIdle(admin, workerDb, Date.now() + DROP_DRAIN_DEADLINE_MS)
  } catch (error) {
    console.warn(
      `[database-env] failed to drop worker database "${workerDb}"`,
      error,
    )
  }
}

export default <Environment>{
  name: 'database',
  viteEnvironment: 'ssr',
  async setup() {
    const workerDb = `${databaseNameOf(baseUrl)}_w${process.pid}`
    {
      await using admin = await openAdminClient()
      await dropWhenIdle(admin, workerDb, Date.now() + DROP_DRAIN_DEADLINE_MS)
      await admin.query(
        `create database "${quoteIdent(workerDb)}" template "${quoteIdent(templateDatabaseName(baseUrl))}" owner "${quoteIdent(owner)}"`,
      )
    }

    try {
      const workerUrl = withDatabaseName(baseUrl, workerDb)
      process.env['DATABASE_URL'] = workerUrl
      process.env['OWNER_DATABASE_URL'] = withDatabaseName(
        process.env['OWNER_DATABASE_URL'] ?? workerUrl,
        workerDb,
      )

      let dbPool: Pool | null = new Pool({
        connectionString: workerUrl,
        max: 5,
      })

      globalThis.getDbPool = () => {
        if (!dbPool) throw new Error('Database pool not initialized')
        return dbPool
      }

      return {
        async teardown() {
          try {
            if (dbPool) {
              const pool = dbPool
              dbPool = null
              await pool.end()
            }
          } finally {
            await dropWorkerDatabase(workerDb)
          }
        },
      }
    } catch (error) {
      await dropWorkerDatabase(workerDb)
      throw error
    }
  },
}
