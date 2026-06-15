import { useSessionExpiredStore } from './session-expired-store.js'

export type SessionExpiryChecker = () => Promise<boolean>

const THROTTLE_MS = 10_000

let checker: SessionExpiryChecker | null = null
let inFlight: Promise<void> | null = null
let lastCompletedAt = 0

export function registerSessionExpiryChecker(next: SessionExpiryChecker) {
  checker = next
  return () => {
    if (checker === next) checker = null
  }
}

async function confirmExpiry(activeChecker: SessionExpiryChecker) {
  try {
    return await activeChecker()
  } catch {
    return false
  }
}

async function runChecker(
  activeChecker: SessionExpiryChecker,
  markExpired: () => void,
) {
  const confirmed = await confirmExpiry(activeChecker)
  if (confirmed) markExpired()
  lastCompletedAt = Date.now()
  inFlight = null
}

export function reportPossibleSessionExpiry() {
  const { expired, markExpired } = useSessionExpiredStore.getState()
  const activeChecker = checker
  if (expired || !activeChecker) return Promise.resolve()
  if (inFlight) return inFlight
  if (Date.now() - lastCompletedAt < THROTTLE_MS) return Promise.resolve()
  inFlight = runChecker(activeChecker, markExpired)
  return inFlight
}
