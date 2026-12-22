import type { PoolClient } from 'pg'

import { Pool } from 'pg'

import { config } from '../config.js'

/** Connections handed out by each pool, so a straggler can be closed on shutdown. */
const live = new WeakMap<Pool, Set<PoolClient>>()

function tracked(instance: Pool) {
  const clients = new Set<PoolClient>()
  live.set(instance, clients)
  instance.on('connect', (client) => {
    clients.add(client)
    client.once('end', () => clients.delete(client))
  })
  return instance
}

/** The API's pool; JIT off (batched collection read with expansion: 155 ms with JIT, 51 ms without). */
export const pool = tracked(
  new Pool({
    connectionString: config.DATABASE_URL,
    options: `-c jit=off -c statement_timeout=${config.PG_STATEMENT_TIMEOUT}`,
    max: config.PG_POOL_MAX,
  }),
)

export const authPool = tracked(
  new Pool({
    connectionString: config.DATABASE_URL,
    options: '-c search_path=app_auth',
    max: config.PG_AUTH_POOL_MAX,
  }),
)

export function liveClients(instance: Pool) {
  return live.get(instance) ?? new Set<PoolClient>()
}
