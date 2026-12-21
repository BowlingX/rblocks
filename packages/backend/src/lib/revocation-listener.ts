import type { PostGraphileInstance } from 'postgraphile'

import { logger } from '@rblocks/core/logger'
import { setTimeout as delay } from 'node:timers/promises'

import { revalidateOwners } from './socket-revalidation.js'

const CHANNEL = 'credential_revoked'
const RESTART_MS = 1000

function parse(payload: string) {
  try {
    return JSON.parse(payload) as { userId?: string; clientId?: string }
  } catch {
    return null
  }
}

type Subscriber = NonNullable<
  NonNullable<
    ReturnType<PostGraphileInstance['getResolvedPreset']>['pgServices']
  >[number]['pgSubscriber']
>

async function revalidateRevoked(events: AsyncIterable<string>) {
  for await (const payload of events) {
    const revoked = parse(payload)
    if (revoked) revalidateOwners(revoked)
  }
}

/** Subscribing throws only once the subscriber was released. */
async function subscribe(subscriber: Subscriber) {
  try {
    return await subscriber.subscribe(CHANNEL)
  } catch {
    return null
  }
}

async function follow(subscriber: Subscriber, restarted = false) {
  const events = await subscribe(subscriber)
  if (!events) return
  if (restarted) revalidateOwners({})
  try {
    await revalidateRevoked(events)
  } catch (error) {
    logger.warn(
      { err: error, component: 'revocations' },
      'Revocation listener lost its connection; restarting',
    )
    await delay(RESTART_MS, undefined, { ref: false })
    await follow(subscriber, true)
  }
}

/**
 * Re-checks the open sockets a revocation touches as soon as Postgres announces
 * it, over the LISTEN connection PostGraphile already holds and ends on release.
 * After losing that connection it listens again and re-checks every socket; the
 * per-socket poll stays the fallback for an announcement that gets lost.
 */
export function listenForRevocations(pgl: PostGraphileInstance) {
  const subscriber = pgl.getResolvedPreset().pgServices?.[0]?.pgSubscriber
  if (subscriber) void follow(subscriber)
}
