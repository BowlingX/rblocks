import type { Pool } from 'pg'
import type { PostGraphileInstance } from 'postgraphile'

import { setTimeout as delay } from 'node:timers/promises'

import { liveClients } from './pool.js'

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
export async function endPools(pools: readonly Pool[]) {
  const ended = Promise.all(pools.map((target) => target.end()))
  const drained = await Promise.race([
    ended.then(() => true),
    delay(DRAIN_TIMEOUT, false),
  ])
  if (drained) return
  for (const target of pools) dropStragglers(target)
  await ended
}

export async function releasePgl(
  instance: PostGraphileInstance,
  pools: readonly Pool[],
) {
  await instance.release()
  await endPools(pools)
}
