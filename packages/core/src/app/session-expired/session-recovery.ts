import {
  confirmed,
  reportPossibleSessionExpiry,
} from './session-expiry-reporter.js'

/** What the server refused: `graphql` for the API, `collaboration` for a document room. */
export type SessionRecoveryReason = 'graphql' | 'collaboration'

/** Renews a session the server refused; resolves true once the new one is in place. */
export type SessionRecovery = (
  reason: SessionRecoveryReason,
) => Promise<boolean>

let recovery: SessionRecovery | null = null
let renewal: Promise<boolean> | null = null
let generation = 0
let renewedIn = 0
const renewedListeners = new Set<() => void>()

export function sessionGeneration() {
  return generation
}

/** Renews refused sessions with `next` instead of the web's expiry check, until the returned function runs. */
export function registerSessionRecovery(next: SessionRecovery) {
  recovery = next
  return () => {
    if (recovery === next) recovery = null
  }
}

/** Runs `listener` after every renewal, before the failed work retries; e.g. to reconnect a socket with the new cookie. */
export function onSessionRenewed(listener: () => void) {
  renewedListeners.add(listener)
  return () => {
    renewedListeners.delete(listener)
  }
}

async function renewWith(
  active: SessionRecovery,
  reason: SessionRecoveryReason,
) {
  const renewed = await confirmed(() => active(reason))
  generation += 1
  if (!renewed) return false
  renewedIn = generation
  try {
    for (const listener of renewedListeners) listener()
    return true
  } catch {
    return false
  }
}

/** Renews the session that work started in `startedIn` was refused with, once per refused session; resolves true when the work may retry. Null without a registered recovery. */
export function recoverSession(
  reason: SessionRecoveryReason,
  startedIn = generation,
): Promise<boolean> | null {
  const active = recovery
  if (!active) {
    void reportPossibleSessionExpiry()
    return null
  }
  if (startedIn < renewedIn) return Promise.resolve(true)
  if (renewal) return renewal
  if (startedIn < generation) return Promise.resolve(false)
  renewal = renewWith(active, reason).finally(() => {
    renewal = null
  })
  return renewal
}
