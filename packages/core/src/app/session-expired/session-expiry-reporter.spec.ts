import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

async function loadFreshModules() {
  vi.resetModules()
  const reporter = await import('./session-expiry-reporter.js')
  const store = await import('./session-expired-store.js')
  return { ...reporter, ...store }
}

describe('reportPossibleSessionExpiry', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('is a no-op without a registered checker', async () => {
    const { reportPossibleSessionExpiry, useSessionExpiredStore } =
      await loadFreshModules()
    await reportPossibleSessionExpiry()
    expect(useSessionExpiredStore.getState().expired).toBe(false)
  })

  it('does not mark expired when the checker denies it', async () => {
    const {
      registerSessionExpiryChecker,
      reportPossibleSessionExpiry,
      useSessionExpiredStore,
    } = await loadFreshModules()
    registerSessionExpiryChecker(() => Promise.resolve(false))
    await reportPossibleSessionExpiry()
    expect(useSessionExpiredStore.getState().expired).toBe(false)
  })

  it('marks expired when the checker confirms', async () => {
    const {
      registerSessionExpiryChecker,
      reportPossibleSessionExpiry,
      useSessionExpiredStore,
    } = await loadFreshModules()
    registerSessionExpiryChecker(() => Promise.resolve(true))
    await reportPossibleSessionExpiry()
    expect(useSessionExpiredStore.getState().expired).toBe(true)
  })

  it('runs the checker once for concurrent reports', async () => {
    const { registerSessionExpiryChecker, reportPossibleSessionExpiry } =
      await loadFreshModules()
    const checker = vi.fn(() => Promise.resolve(false))
    registerSessionExpiryChecker(checker)
    await Promise.all([
      reportPossibleSessionExpiry(),
      reportPossibleSessionExpiry(),
    ])
    expect(checker).toHaveBeenCalledTimes(1)
  })

  it('throttles follow-up reports until the window elapses', async () => {
    const { registerSessionExpiryChecker, reportPossibleSessionExpiry } =
      await loadFreshModules()
    const checker = vi.fn(() => Promise.resolve(false))
    registerSessionExpiryChecker(checker)

    await reportPossibleSessionExpiry()
    await reportPossibleSessionExpiry()
    expect(checker).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(11_000)
    await reportPossibleSessionExpiry()
    expect(checker).toHaveBeenCalledTimes(2)
  })

  it('short-circuits once expired', async () => {
    const {
      registerSessionExpiryChecker,
      reportPossibleSessionExpiry,
      useSessionExpiredStore,
    } = await loadFreshModules()
    const checker = vi.fn(() => Promise.resolve(true))
    registerSessionExpiryChecker(checker)

    await reportPossibleSessionExpiry()
    expect(useSessionExpiredStore.getState().expired).toBe(true)

    vi.advanceTimersByTime(11_000)
    await reportPossibleSessionExpiry()
    expect(checker).toHaveBeenCalledTimes(1)
  })

  it('swallows checker rejections', async () => {
    const {
      registerSessionExpiryChecker,
      reportPossibleSessionExpiry,
      useSessionExpiredStore,
    } = await loadFreshModules()
    registerSessionExpiryChecker(() => Promise.reject(new Error('offline')))
    await expect(reportPossibleSessionExpiry()).resolves.toBeUndefined()
    expect(useSessionExpiredStore.getState().expired).toBe(false)
  })

  it('ignores reports after the checker was unregistered', async () => {
    const {
      registerSessionExpiryChecker,
      reportPossibleSessionExpiry,
      useSessionExpiredStore,
    } = await loadFreshModules()
    const unregister = registerSessionExpiryChecker(() => Promise.resolve(true))
    unregister()
    await reportPossibleSessionExpiry()
    expect(useSessionExpiredStore.getState().expired).toBe(false)
  })
})
