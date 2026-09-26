import type { Pool } from 'pg'

import type { AppAuthInstance } from '#lib/auth.js'

export interface CliPools {
  pool: Pool
  authPool: Pool
}

/** Loads the pools inside the call, so `--help` never reaches the environment check in `config.ts`. */
export async function withPools<T>(body: (pools: CliPools) => Promise<T>) {
  const { authPool, pool } = await import('#pg/pool.js')
  try {
    return await body({ pool, authPool })
  } finally {
    await Promise.all([pool.end(), authPool.end()])
  }
}

export function withAuthPool<T>(body: (authPool: Pool) => Promise<T>) {
  return withPools(({ authPool }) => body(authPool))
}

export function withAuth<T>(
  body: (auth: AppAuthInstance, authPool: Pool) => Promise<T>,
) {
  return withPools(async ({ authPool }) => {
    const { createAuth } = await import('#lib/auth.js')
    const auth = createAuth(authPool)
    await auth.$context
    return body(auth, authPool)
  })
}
