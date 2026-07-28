import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { RemoteEditingTarget } from './remote-editing.js'

import { EXIT_MS } from './remote-editing-indicator.js'
import {
  MIN_VISIBLE_MS,
  useHeldEditingTargets,
} from './use-held-editing-targets.js'

function target(
  node: string,
  overrides: Partial<RemoteEditingTarget> = {},
): RemoteEditingTarget {
  return {
    name: 'Agent',
    color: '#123456',
    node,
    parallel: false,
    ...overrides,
  }
}

function setup(targets: RemoteEditingTarget[], key = 'root') {
  return renderHook(
    (props: { targets: RemoteEditingTarget[]; key: string }) =>
      useHeldEditingTargets(props.targets, props.key),
    { initialProps: { targets, key } },
  )
}

describe('useHeldEditingTargets', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows an appearing target as active', () => {
    const { result } = setup([target('a')])
    expect(result.current).toHaveLength(1)
    expect(result.current[0]).toMatchObject({ node: 'a', phase: 'active' })
  })

  it('keeps a cleared target until MIN_VISIBLE_MS, then fades and removes it', () => {
    const { result, rerender } = setup([target('a')])
    rerender({ targets: [], key: 'root' })

    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS - 1))
    expect(result.current[0]).toMatchObject({ phase: 'active' })

    act(() => vi.advanceTimersByTime(1))
    expect(result.current[0]).toMatchObject({ phase: 'exiting' })

    act(() => vi.advanceTimersByTime(EXIT_MS))
    expect(result.current).toHaveLength(0)
  })

  it('exits immediately once the minimum display has passed', () => {
    const { result, rerender } = setup([target('a')])
    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS + 3000))

    rerender({ targets: [], key: 'root' })
    act(() => vi.advanceTimersByTime(0))
    expect(result.current[0]).toMatchObject({ phase: 'exiting' })

    act(() => vi.advanceTimersByTime(EXIT_MS))
    expect(result.current).toHaveLength(0)
  })

  it('restores a reappearing target to active under the same key', () => {
    const { result, rerender } = setup([target('a')])
    const key = result.current[0]!.key
    rerender({ targets: [], key: 'root' })
    act(() => vi.advanceTimersByTime(800))

    rerender({ targets: [target('a')], key: 'root' })
    expect(result.current[0]).toMatchObject({ phase: 'active', key })

    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS + EXIT_MS + 5000))
    expect(result.current[0]).toMatchObject({ phase: 'active', key })
  })

  it('eases a target mid-fade back to active', () => {
    const { result, rerender } = setup([target('a')])
    rerender({ targets: [], key: 'root' })
    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS))
    expect(result.current[0]).toMatchObject({ phase: 'exiting' })

    rerender({ targets: [target('a')], key: 'root' })
    expect(result.current[0]).toMatchObject({ phase: 'active' })

    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS + EXIT_MS))
    expect(result.current[0]).toMatchObject({ phase: 'active' })
  })

  it('resets without a fade when the doc key changes', () => {
    const { result, rerender } = setup([target('a')])
    rerender({ targets: [], key: 'symbol-1' })
    expect(result.current).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('cancels all timers on unmount', () => {
    const { rerender, unmount } = setup([target('a')])
    rerender({ targets: [], key: 'root' })
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
