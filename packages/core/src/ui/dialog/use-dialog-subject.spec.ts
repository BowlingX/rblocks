import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useDialogSubject } from './use-dialog-subject.js'

describe('useDialogSubject', () => {
  it('keeps the subject through the close transition and clears it once complete', () => {
    const { result } = renderHook(() => useDialogSubject<string>())

    act(() => result.current.show('alpha'))
    expect(result.current.open).toBe(true)
    expect(result.current.subject).toBe('alpha')

    act(() => result.current.onOpenChange(false))
    expect(result.current.open).toBe(false)
    expect(result.current.subject).toBe('alpha')

    act(() => result.current.onOpenChangeComplete(false))
    expect(result.current.subject).toBeNull()
  })

  it('does not clear a subject that was reopened while closing', () => {
    const { result } = renderHook(() => useDialogSubject<string>())

    act(() => result.current.show('alpha'))
    act(() => result.current.close())
    act(() => result.current.show('beta'))
    act(() => result.current.onOpenChangeComplete(false))

    expect(result.current.open).toBe(true)
    expect(result.current.subject).toBe('beta')
  })

  it('leaves focus to the dialog that follows a closeThen', () => {
    const { result } = renderHook(() => useDialogSubject<string>())

    act(() => result.current.show('alpha'))
    expect(result.current.finalFocus).toBe(true)

    act(() => result.current.closeThen(() => {}))
    expect(result.current.finalFocus).toBe(false)

    act(() => result.current.show('beta'))
    act(() => result.current.close())
    expect(result.current.finalFocus).toBe(true)
  })
})
