import { describe, expect, it, vi } from 'vitest'

async function loadFreshModules() {
  vi.resetModules()
  const recovery = await import('./session-recovery.js')
  const reporter = await import('./session-expiry-reporter.js')
  const store = await import('./session-expired-store.js')
  return { ...recovery, ...reporter, ...store }
}

describe('recoverSession', () => {
  it('leaves a refused session to the web expiry dialog without a recovery', async () => {
    const {
      recoverSession,
      registerSessionExpiryChecker,
      useSessionExpiredStore,
    } = await loadFreshModules()
    const checker = vi.fn(() => Promise.resolve(true))
    registerSessionExpiryChecker(checker)
    expect(recoverSession('graphql')).toBeNull()
    await vi.waitFor(() =>
      expect(useSessionExpiredStore.getState().expired).toBe(true),
    )
    expect(checker).toHaveBeenCalledOnce()
  })

  it('renews once for concurrent failures and tells every one of them', async () => {
    const { recoverSession, registerSessionRecovery, onSessionRenewed } =
      await loadFreshModules()
    const { promise, resolve } = Promise.withResolvers<boolean>()
    const recovery = vi.fn(() => promise)
    const renewed = vi.fn()
    registerSessionRecovery(recovery)
    onSessionRenewed(renewed)
    const first = recoverSession('graphql')
    const second = recoverSession('collaboration')
    resolve(true)
    expect(await first).toBe(true)
    expect(await second).toBe(true)
    expect(recovery).toHaveBeenCalledExactlyOnceWith('graphql')
    expect(renewed).toHaveBeenCalledOnce()
  })

  it('renews again for a failure after the last renewal settled', async () => {
    const { recoverSession, registerSessionRecovery } = await loadFreshModules()
    const recovery = vi.fn(() => Promise.resolve(false))
    registerSessionRecovery(recovery)
    expect(await recoverSession('graphql')).toBe(false)
    expect(await recoverSession('graphql')).toBe(false)
    expect(recovery).toHaveBeenCalledTimes(2)
  })

  it('asks once for work refused with a session that a renewal could not renew', async () => {
    const { recoverSession, registerSessionRecovery, sessionGeneration } =
      await loadFreshModules()
    const recovery = vi.fn(() => Promise.resolve(false))
    registerSessionRecovery(recovery)
    const query = sessionGeneration()
    const subscription = sessionGeneration()
    expect(await recoverSession('graphql', query)).toBe(false)
    expect(await recoverSession('graphql', subscription)).toBe(false)
    expect(recovery).toHaveBeenCalledOnce()
    expect(await recoverSession('collaboration', sessionGeneration())).toBe(
      false,
    )
    expect(recovery).toHaveBeenCalledTimes(2)
  })

  it('joins the renewal in flight for work that started before a renewal could not renew', async () => {
    const { recoverSession, registerSessionRecovery, sessionGeneration } =
      await loadFreshModules()
    const { promise, resolve } = Promise.withResolvers<boolean>()
    const recovery = vi
      .fn(() => promise)
      .mockImplementationOnce(() => Promise.resolve(false))
    registerSessionRecovery(recovery)
    const older = sessionGeneration()
    expect(await recoverSession('graphql', older)).toBe(false)
    const newer = recoverSession('graphql', sessionGeneration())
    const joined = recoverSession('collaboration', older)
    resolve(true)
    expect(await Promise.all([newer, joined])).toEqual([true, true])
    expect(recovery).toHaveBeenCalledTimes(2)
  })

  it('lets work that started before the latest renewal retry without renewing again', async () => {
    const { recoverSession, registerSessionRecovery, sessionGeneration } =
      await loadFreshModules()
    const recovery = vi.fn(() => Promise.resolve(true))
    registerSessionRecovery(recovery)
    const startedIn = sessionGeneration()
    expect(await recoverSession('graphql', startedIn)).toBe(true)
    expect(await recoverSession('collaboration', startedIn)).toBe(true)
    expect(recovery).toHaveBeenCalledOnce()
    expect(sessionGeneration()).toBe(startedIn + 1)
    expect(await recoverSession('graphql', sessionGeneration())).toBe(true)
    expect(recovery).toHaveBeenCalledTimes(2)
  })

  it('counts a recovery that throws as not renewed and stops after unregistering', async () => {
    const {
      recoverSession,
      registerSessionRecovery,
      onSessionRenewed,
      useSessionExpiredStore,
    } = await loadFreshModules()
    const renewed = vi.fn()
    onSessionRenewed(renewed)
    const unregister = registerSessionRecovery(() => {
      throw new Error('bridge closed')
    })
    expect(await recoverSession('collaboration')).toBe(false)
    expect(renewed).not.toHaveBeenCalled()
    unregister()
    expect(recoverSession('collaboration')).toBeNull()
    expect(useSessionExpiredStore.getState().expired).toBe(false)
  })
})
