import type { Environment } from 'vitest/environments'

import dotenvx from '@dotenvx/dotenvx'
import { $ } from 'execa'
import { Pool } from 'pg'

declare global {
  function getDbPool(): Pool
}

const { parsed: env } = dotenvx.config({
  path: ['.env', '.migrate.env', '.env.test'],
  override: true,
  quiet: true,
})

let migrationsInitialized = false

export default <Environment>{
  name: 'database',
  viteEnvironment: 'ssr',
  async setup() {
    let dbPool: Pool | null = null

    if (!migrationsInitialized) {
      const execOpts = {
        extendEnv: false,
        env: { ...process.env, ...env },
        cwd: import.meta.dirname,
      } as const

      await $(execOpts)`graphile-migrate reset --erase`
      await $(execOpts)`graphile-migrate watch --once`

      await $(
        execOpts,
      )`graphile-worker --schema-only -c ${env?.DATABASE_URL ?? ''}`

      migrationsInitialized = true
    }

    dbPool = new Pool({
      connectionString: env?.DATABASE_URL,
    })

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
