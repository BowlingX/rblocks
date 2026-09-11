import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import type { ManagedUserRowFragment } from '#gql/graphql.js'

import { useUserDialogs } from './use-user-dialogs.js'

const user = { rowId: 'u1', name: 'Ada' } as ManagedUserRowFragment

describe('useUserDialogs', () => {
  it('opens one dialog at a time for the chosen user', () => {
    const { result } = renderHook(() => useUserDialogs())

    act(() => result.current.openRole(user))
    expect(result.current.isOpen('role')).toBe(true)
    expect(result.current.userFor('role')).toBe(user)
    expect(result.current.isOpen('ban')).toBe(false)
    expect(result.current.userFor('ban')).toBeNull()

    act(() => result.current.openInvite())
    expect(result.current.isOpen('invite')).toBe(true)
    expect(result.current.isOpen('role')).toBe(false)
  })

  it('keeps the user until the close transition completed', () => {
    const { result } = renderHook(() => useUserDialogs())

    act(() => result.current.openBan(user))
    act(() => result.current.close())
    expect(result.current.isOpen('ban')).toBe(false)
    expect(result.current.userFor('ban')).toBe(user)

    act(() => result.current.onOpenChangeComplete(false))
    expect(result.current.userFor('ban')).toBeNull()
  })
})
