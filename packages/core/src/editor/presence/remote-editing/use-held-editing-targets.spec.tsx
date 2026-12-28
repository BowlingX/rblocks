import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  MAX_REMOTE_EDITING_TARGETS,
  type RemoteEditingTarget,
} from './remote-editing.js'
import {
  MIN_VISIBLE_MS,
  useHeldEditingTargets,
} from './use-held-editing-targets.js'

function target(node: string, overrides: Partial<RemoteEditingTarget> = {}) {
  return {
    name: 'Agent',
    color: '#123456',
    node,
    parallel: false,
    ...overrides,
  }
}

function setup(targets: RemoteEditingTarget[]) {
  return renderHook(
    (props: { targets: RemoteEditingTarget[] }) =>
      useHeldEditingTargets(props.targets),
    { initialProps: { targets } },
  )
}

describe('useHeldEditingTargets', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('emits an appearing target with its key', () => {
    const { result } = setup([target('a')])
    expect(result.current).toHaveLength(1)
    expect(result.current[0]).toMatchObject({ node: 'a' })
    expect(result.current[0]!.key).toBeTruthy()
  })

  it('keeps a cleared target until MIN_VISIBLE_MS, then removes it', () => {
    const { result, rerender } = setup([target('a')])
    rerender({ targets: [] })

    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS - 1))
    expect(result.current).toHaveLength(1)

    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toHaveLength(0)
  })

  it('removes immediately once the minimum display has passed', () => {
    const { result, rerender } = setup([target('a')])
    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS + 3000))

    rerender({ targets: [] })
    act(() => vi.advanceTimersByTime(0))
    expect(result.current).toHaveLength(0)
  })

  it('restores a reappearing target under the same key', () => {
    const { result, rerender } = setup([target('a')])
    const key = result.current[0]!.key
    rerender({ targets: [] })
    act(() => vi.advanceTimersByTime(800))

    rerender({ targets: [target('a')] })
    expect(result.current[0]).toMatchObject({ node: 'a', key })

    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS + 5000))
    expect(result.current[0]).toMatchObject({ node: 'a', key })
  })

  it('evicts lingering targets so the held set stays within the reader cap', () => {
    const batch = (prefix: string) =>
      Array.from({ length: MAX_REMOTE_EDITING_TARGETS }, (_, i) =>
        target(`${prefix}-${i}`),
      )
    const { result, rerender } = setup(batch('first'))

    rerender({ targets: batch('second') })
    rerender({ targets: batch('third') })

    expect(result.current).toHaveLength(MAX_REMOTE_EDITING_TARGETS)
    expect(result.current.every((held) => held.node.startsWith('third'))).toBe(
      true,
    )
  })

  it('removes targets one by one as the minimum display of each passes', () => {
    const nodes = () => result.current.map((held) => held.node)
    const { result, rerender } = setup([target('a')])
    act(() => vi.advanceTimersByTime(1000))
    rerender({ targets: [target('a'), target('b')] })
    rerender({ targets: [] })
    expect(nodes()).toEqual(['a', 'b'])

    act(() => vi.advanceTimersByTime(MIN_VISIBLE_MS - 1000))
    expect(nodes()).toEqual(['b'])

    act(() => vi.advanceTimersByTime(1000))
    expect(nodes()).toEqual([])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('updates a held target in its place', () => {
    const { result, rerender } = setup([target('a'), target('b')])
    rerender({ targets: [target('b'), target('a', { color: '#654321' })] })
    expect(result.current).toMatchObject([
      { node: 'a', color: '#654321' },
      { node: 'b' },
    ])
  })

  it('cancels all timers on unmount', () => {
    const { rerender, unmount } = setup([target('a')])
    rerender({ targets: [] })
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
