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
let renewedIn = 0
const renewedListeners = new Set<() => void>()

/** Counts the renewals that finished so far, renewed or not; work takes it when it starts, to hand it to `recoverSession` once the server refused it. */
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

async function attempt(active: SessionRecovery, reason: SessionRecoveryReason) {
  try {
    return await active(reason)
  } catch {
    return false
  }
}

async function renewWith(
  active: SessionRecovery,
  reason: SessionRecoveryReason,
) {
  const renewed = await attempt(active, reason)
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

/**
 * Reports that the server refused the session to work that started in the
 * `startedIn` generation, the current one by default. A registered recovery
 * renews it once for every failure that arrives meanwhile, and the promise
 * says whether it did; a recovery or listener that throws counts as not
 * renewed. Work that started before a renewal finished starts none: it
 * resolves true right away when one renewed since, to retry on the new
 * session, joins the renewal in flight, and else resolves false, as the
 * session it was refused with could not be renewed. Without a recovery the
 * web's expiry check runs, which shows the reload dialog, and this returns
 * null.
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
  if (startedIn < renewedIn) return Promise.resolve(true)
  if (renewal) return renewal
  if (startedIn < generation) return Promise.resolve(false)
  renewal = renewWith(active, reason).finally(() => {
    renewal = null
  })
  return renewal
}
