import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { setSessionToken } from './__tests__/use-session-mock.js'
import { useOnSessionTokenRotation } from './use-session-token-rotation.js'

vi.mock(
  '#app/auth/client.jsx',
  async () =>
    (await import('./__tests__/use-session-mock.js')).mockUseSessionModule,
)

describe('useOnSessionTokenRotation', () => {
  it('does not fire on mount or while the token is stable', () => {
    const onRotate = vi.fn()
    setSessionToken('token-a')
    const { rerender } = renderHook(() => useOnSessionTokenRotation(onRotate))
    rerender()
    expect(onRotate).not.toHaveBeenCalled()
  })

  it('fires once when the token rotates', () => {
    const onRotate = vi.fn()
    setSessionToken('token-a')
    const { rerender } = renderHook(() => useOnSessionTokenRotation(onRotate))

    setSessionToken('token-b')
    rerender()
    rerender()

    expect(onRotate).toHaveBeenCalledTimes(1)
  })

  it('ignores signing in from a logged-out state', () => {
    const onRotate = vi.fn()
    setSessionToken(null)
    const { rerender } = renderHook(() => useOnSessionTokenRotation(onRotate))

    setSessionToken('token-a')
    rerender()

    expect(onRotate).not.toHaveBeenCalled()
  })

  it('ignores losing the session', () => {
    const onRotate = vi.fn()
    setSessionToken('token-a')
    const { rerender } = renderHook(() => useOnSessionTokenRotation(onRotate))

    setSessionToken(null)
    rerender()

    expect(onRotate).not.toHaveBeenCalled()
  })
})
