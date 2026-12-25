import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { usePaneState } from './use-pane-state.js'

const OPTIONS = {
  defaultShare: 0.45,
  minHeight: 120,
  minRemaining: 100,
  storageKey: 'pane',
}

const openPane = () => renderHook(() => usePaneState(OPTIONS)).result

describe('usePaneState', () => {
  afterEach(() => window.localStorage.clear())

  it('opens at its default height within its bounds', () => {
    const { open, height } = openPane().current
    expect(open).toBe(true)
    expect(height).toBe('clamp(120px, 45%, 100% - 100px)')
  })

  it('remembers its height and that it is folded', () => {
    window.localStorage.setItem('pane', '0.3 open')
    const pane = openPane()
    expect(pane.current.height).toContain('30%')
    act(() => pane.current.setOpen(false))

    expect(openPane().current.open).toBe(false)
    expect(openPane().current.height).toContain('30%')
  })

  it.each(['', '2 open', 'NaN closed', '0.3'])(
    'ignores a stored value of "%s"',
    (stored) => {
      window.localStorage.setItem('pane', stored)
      const { open, height } = openPane().current
      expect(open).toBe(true)
      expect(height).toContain('45%')
    },
  )
})
