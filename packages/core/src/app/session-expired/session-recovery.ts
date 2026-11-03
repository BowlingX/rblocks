import { reportPossibleSessionExpiry } from './session-expiry-reporter.js'

/** What the server refused: `graphql` for the API, `collaboration` for a document room. */
export type SessionRecoveryReason = 'graphql' | 'collaboration'

/** Renews a session the server refused; resolves true once the new one is in place. */
export type SessionRecovery = (
  reason: SessionRecoveryReason,
) => Promise<boolean>

let recovery: SessionRecovery | null = null
let renewal: Promise<boolean> | null = null
let generation = 0
const renewedListeners = new Set<() => void>()

/** Counts the renewals so far; work takes it when it starts, to hand it to `recoverSession` once the server refused it. */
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

function renewedOnce() {
  generation += 1
  for (const listener of renewedListeners) listener()
}

async function renewWith(
  active: SessionRecovery,
  reason: SessionRecoveryReason,
) {
  try {
    const renewed = await active(reason)
    if (renewed) renewedOnce()
    return renewed
  } catch {
    return false
  }
}

/**
 * Reports that the server refused the session to work that started in the
 * `startedIn` generation, the current one by default. A registered recovery
 * renews it once for every failure that arrives meanwhile, and the promise
 * says whether it did; a recovery or listener that throws counts as not
 * renewed. Work that started before the latest renewal finished resolves true
 * right away, to retry on the new session. Without a recovery the web's expiry
 * check runs, which shows the reload dialog, and this returns null.
 */
export function recoverSession(
  reason: SessionRecoveryReason,
  startedIn = generation,
): Promise<boolean> | null {
  const active = recovery
  if (!active) {
    void reportPossibleSessionExpiry()
    return null
  }
  if (startedIn < generation) return Promise.resolve(true)
  renewal ??= renewWith(active, reason).finally(() => {
    renewal = null
  })
  return renewal
}
