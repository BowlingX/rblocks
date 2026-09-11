import type { Pool } from 'pg'

import { setTimeout as delay } from 'node:timers/promises'
import { postgraphile } from 'postgraphile'

import { preset } from './graphile-config.js'
import { authPool, liveClients, pool } from './pool.js'

export const pgl = postgraphile(preset)

/** How long a checked-out client may hold the pool open before it is dropped. */
const DRAIN_TIMEOUT = 2_000

function dropStragglers(target: Pool) {
  for (const client of liveClients(target)) {
    try {
      client.release(true)
    } catch {
      // Returned to the pool between the deadline and here.
    }
  }
}

/**
 * `end()` resolves only once every client is back in the pool. PostGraphile's
 * `PgSubscriber.release()` hands its LISTEN client back without awaiting and can
 * lose it altogether, so that client would otherwise keep the pool - and with it
 * a dev reload or a container stop - waiting forever.
 */
export async function releaseDatabase() {
  await pgl.release()
  const pools = [pool, authPool]
  const ended = Promise.all(pools.map((target) => target.end()))
  const drained = await Promise.race([
    ended.then(() => true),
    delay(DRAIN_TIMEOUT, false),
  ])
  if (drained) return
  for (const target of pools) dropStragglers(target)
  await ended
}
