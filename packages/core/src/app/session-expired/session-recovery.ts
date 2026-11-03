import { reportPossibleSessionExpiry } from './session-expiry-reporter.js'

/** What the server refused: `graphql` for the API, `collaboration` for a document room. */
export type SessionRecoveryReason = 'graphql' | 'collaboration'

/** Renews a session the server refused; resolves true once the new one is in place. */
export type SessionRecovery = (
  reason: SessionRecoveryReason,
) => Promise<boolean>

let recovery: SessionRecovery | null = null
let renewal: Promise<boolean> | null = null
const renewedListeners = new Set<() => void>()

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
  try {
    const renewed = await active(reason)
    if (renewed) for (const listener of renewedListeners) listener()
    return renewed
  } catch {
    return false
  }
}

/**
 * Reports that the server refused the session. A registered recovery renews
 * it once for every failure that arrives meanwhile, and the promise says
 * whether it did; a recovery or listener that throws counts as not renewed. Without one the web's expiry check runs, which shows the
 * reload dialog, and this returns null.
 */
export function recoverSession(
  reason: SessionRecoveryReason,
): Promise<boolean> | null {
  const active = recovery
  if (!active) {
    void reportPossibleSessionExpiry()
    return null
  }
  renewal ??= renewWith(active, reason).finally(() => {
    renewal = null
  })
  return renewal
}
