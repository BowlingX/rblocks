import type { DpopReplayStore } from '@better-auth/core/oauth2'

const SWEEP_INTERVAL_MS = 10_000

/** Holds keys until they expire, such as the DPoP proofs and MCP App nonces already used. */
export interface OnceStore {
  /** Holds `key` for `ttlMs`; false when it is held already. */
  claim(key: string, ttlMs: number): Promise<boolean>
}

export function createMemoryOnceStore(now: () => number = Date.now): OnceStore {
  const held = new Map<string, number>()
  let sweepAt = 0
  return {
    claim(key, ttlMs) {
      const at = now()
      if (at >= sweepAt) {
        sweepAt = at + SWEEP_INTERVAL_MS
        for (const [entry, expiresAt] of held) {
          if (expiresAt <= at) held.delete(entry)
        }
      }
      if ((held.get(key) ?? at) > at) return Promise.resolve(false)
      held.set(key, at + ttlMs)
      return Promise.resolve(true)
    },
  }
}

export function dpopReplayStoreOf(once: OnceStore): DpopReplayStore {
  return {
    reserve: ({ key, expiresAt, now }) =>
      once.claim(`dpop:${key}`, expiresAt.getTime() - now.getTime()),
  }
}
