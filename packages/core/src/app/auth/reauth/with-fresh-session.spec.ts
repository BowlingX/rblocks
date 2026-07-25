import { afterEach, describe, expect, it, vi } from 'vitest'

import { useReauthStore } from './reauth-store.js'
import { withFreshSession } from './with-fresh-session.js'

const notFresh = { data: null, error: { code: 'SESSION_NOT_FRESH' } }

function waitForPrompt() {
  return vi.waitFor(() =>
    expect(useReauthStore.getState().pending).not.toBeNull(),
  )
}

describe('withFreshSession', () => {
  afterEach(() => {
    useReauthStore.getState().settle(false)
  })

  it('returns the result without prompting when the action succeeds', async () => {
    const action = vi.fn(() => Promise.resolve({ data: 'ok', error: null }))

    await expect(withFreshSession(action)).resolves.toEqual({
      data: 'ok',
      error: null,
    })
    expect(action).toHaveBeenCalledTimes(1)
    expect(useReauthStore.getState().pending).toBeNull()
  })

  it('does not prompt for unrelated error codes', async () => {
    const failure = { data: null, error: { code: 'INVALID_PASSWORD' } }
    const action = vi.fn(() => Promise.resolve(failure))

    await expect(withFreshSession(action)).resolves.toBe(failure)
    expect(action).toHaveBeenCalledTimes(1)
    expect(useReauthStore.getState().pending).toBeNull()
  })

  it('retries once after a confirmed re-authentication', async () => {
    const retried = { data: 'ok', error: null }
    const action = vi
      .fn<() => Promise<typeof notFresh | typeof retried>>()
      .mockResolvedValueOnce(notFresh)
      .mockResolvedValueOnce(retried)

    const pending = withFreshSession(action)
    await waitForPrompt()
    useReauthStore.getState().settle(true)

    await expect(pending).resolves.toBe(retried)
    expect(action).toHaveBeenCalledTimes(2)
  })

  it('returns the original error when the prompt is cancelled', async () => {
    const action = vi.fn(() => Promise.resolve(notFresh))

    const pending = withFreshSession(action)
    await waitForPrompt()
    useReauthStore.getState().settle(false)

    await expect(pending).resolves.toBe(notFresh)
    expect(action).toHaveBeenCalledTimes(1)
  })

  it('shares one prompt across concurrent stale actions', async () => {
    const first = vi.fn(() => Promise.resolve(notFresh))
    const second = vi.fn(() => Promise.resolve(notFresh))

    const pending = Promise.all([
      withFreshSession(first),
      withFreshSession(second),
    ])
    await waitForPrompt()
    useReauthStore.getState().settle(true)

    await pending
    expect(first).toHaveBeenCalledTimes(2)
    expect(second).toHaveBeenCalledTimes(2)
  })

  it('prompts again after a settled prompt', async () => {
    const action = vi.fn(() => Promise.resolve(notFresh))

    void withFreshSession(action)
    await waitForPrompt()
    const first = useReauthStore.getState().pending
    useReauthStore.getState().settle(false)

    void withFreshSession(action)
    await waitForPrompt()

    expect(useReauthStore.getState().pending).not.toBe(first)
  })
})
