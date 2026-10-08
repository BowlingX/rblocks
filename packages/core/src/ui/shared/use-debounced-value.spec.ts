import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useDebouncedValue } from './use-debounced-value.js'

function setup() {
  return renderHook(({ value }) => useDebouncedValue(value, 250), {
    initialProps: { value: 'saved' },
  })
}

describe('useDebouncedValue', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('skips a change reverted within the delay', () => {
    const { result, rerender } = setup()
    rerender({ value: 'saving' })
    act(() => vi.advanceTimersByTime(200))
    rerender({ value: 'saved' })
    act(() => vi.advanceTimersByTime(100))
    expect(result.current).toBe('saved')
  })

  it('shows a change that holds for the delay', () => {
    const { result, rerender } = setup()
    rerender({ value: 'saving' })
    act(() => vi.advanceTimersByTime(249))
    expect(result.current).toBe('saved')
    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBe('saving')
  })
})
