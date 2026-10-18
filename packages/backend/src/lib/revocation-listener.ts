import type { PostGraphileInstance } from 'postgraphile'

import { logger } from '@rblocks/core/logger'

import { revalidateOwners } from './socket-revalidation.js'

const CHANNEL = 'credential_revoked'

function parse(payload: string) {
  try {
    return JSON.parse(payload) as { userId?: string; clientId?: string }
  } catch {
    return null
  }
}

/**
 * Re-checks the open sockets a revocation touches as soon as Postgres announces
 * it, over the LISTEN connection PostGraphile already holds and ends on release;
 * the per-socket poll stays the fallback for an announcement that gets lost.
 */
export function listenForRevocations(pgl: PostGraphileInstance) {
  const subscriber = pgl.getResolvedPreset().pgServices?.[0]?.pgSubscriber
  if (!subscriber) return
  void (async () => {
    for await (const payload of await subscriber.subscribe(CHANNEL)) {
      const revoked = parse(payload)
      if (!revoked) continue
      revalidateOwners(revoked)
    }
  })().catch((error: unknown) => {
    logger.error(
      { err: error, component: 'revocations' },
      'Revocation listener stopped',
    )
  })
}
