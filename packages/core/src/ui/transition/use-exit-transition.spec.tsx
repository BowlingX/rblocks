import { StrictMode } from 'react'

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  EXIT_GRACE_MS,
  type ExitTransitionOptions,
  useExitTransition,
  useSettleOnTransitionEnd,
} from './use-exit-transition.js'

interface Item {
  id: string
  value?: number
}

const EXIT_MS = 300
const FALLBACK_MS = EXIT_MS + EXIT_GRACE_MS

const keyOf = (item: Item) => item.id

interface HookProps {
  items: Item[]
  enabled?: boolean
}

function setup(
  items: Item[],
  options: Partial<ExitTransitionOptions<Item>> = {},
) {
  const initialProps: HookProps = { items }
  return renderHook(
    (props: HookProps) =>
      useExitTransition(props.items, {
        keyOf,
        exitMs: EXIT_MS,
        enabled: props.enabled,
        ...options,
      }),
    { initialProps, wrapper: StrictMode },
  )
}

describe('useExitTransition', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('passes current items through as active', () => {
    const { result } = setup([{ id: 'a' }, { id: 'b' }])
    expect(result.current.entries).toEqual([
      { key: 'a', item: { id: 'a' }, phase: 'active' },
      { key: 'b', item: { id: 'b' }, phase: 'active' },
    ])
  })

  it('keeps a removed item as exiting until the fallback deadline', () => {
    const { result, rerender } = setup([{ id: 'a' }])
    rerender({ items: [] })

    expect(result.current.entries).toEqual([
      { key: 'a', item: { id: 'a' }, phase: 'exiting' },
    ])

    act(() => vi.advanceTimersByTime(FALLBACK_MS - 1))
    expect(result.current.entries).toHaveLength(1)

    act(() => vi.advanceTimersByTime(1))
    expect(result.current.entries).toHaveLength(0)
  })

  it('settles an exiting item immediately', () => {
    const { result, rerender } = setup([{ id: 'a' }])
    rerender({ items: [] })

    act(() => result.current.settleExit('a'))
    expect(result.current.entries).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('ignores settling an active or unknown key', () => {
    const { result } = setup([{ id: 'a' }])

    act(() => result.current.settleExit('a'))
    act(() => result.current.settleExit('missing'))
    expect(result.current.entries).toEqual([
      { key: 'a', item: { id: 'a' }, phase: 'active' },
    ])
  })

  it('freezes the last value of an exiting item', () => {
    const item = { id: 'a', value: 1 }
    const { result, rerender } = setup([item])
    rerender({ items: [] })

    expect(result.current.entries[0]!.item).toBe(item)
  })

  it('restores a re-added key to a single active entry', () => {
    const { result, rerender } = setup([{ id: 'a' }])
    rerender({ items: [] })
    act(() => vi.advanceTimersByTime(EXIT_MS / 2))

    rerender({ items: [{ id: 'a', value: 2 }] })
    expect(result.current.entries).toEqual([
      { key: 'a', item: { id: 'a', value: 2 }, phase: 'active' },
    ])

    act(() => vi.advanceTimersByTime(FALLBACK_MS * 2))
    expect(result.current.entries).toHaveLength(1)
  })

  it('keeps a stable entry order when an item flips to exiting', () => {
    const { result, rerender } = setup([{ id: 'a' }, { id: 'b' }])
    rerender({ items: [{ id: 'b' }] })

    expect(result.current.entries.map((entry) => entry.key)).toEqual(['a', 'b'])
  })

  it('expires staggered removals at their own deadlines', () => {
    const { result, rerender } = setup([{ id: 'a' }, { id: 'b' }])
    rerender({ items: [{ id: 'b' }] })

    act(() => vi.advanceTimersByTime(100))
    rerender({ items: [] })

    act(() => vi.advanceTimersByTime(FALLBACK_MS - 100))
    expect(result.current.entries).toEqual([
      { key: 'b', item: { id: 'b' }, phase: 'exiting' },
    ])

    act(() => vi.advanceTimersByTime(100))
    expect(result.current.entries).toHaveLength(0)
  })

  it('clears exiting state when disabled', () => {
    const { result, rerender } = setup([{ id: 'a' }, { id: 'b' }])
    rerender({ items: [{ id: 'b' }] })
    expect(result.current.entries).toHaveLength(2)

    rerender({ items: [{ id: 'b' }], enabled: false })
    expect(result.current.entries).toEqual([
      { key: 'b', item: { id: 'b' }, phase: 'active' },
    ])
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does not exit items that vanished while disabled', () => {
    const { result, rerender } = setup([{ id: 'a' }])
    rerender({ items: [{ id: 'a' }], enabled: false })
    rerender({ items: [], enabled: false })

    rerender({ items: [{ id: 'b' }], enabled: true })
    expect(result.current.entries).toEqual([
      { key: 'b', item: { id: 'b' }, phase: 'active' },
    ])
  })

  it('clears its timer on unmount', () => {
    const { rerender, unmount } = setup([{ id: 'a' }])
    rerender({ items: [] })
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('useSettleOnTransitionEnd', () => {
  const element = {} as EventTarget
  const opacityEnd = {
    target: element,
    currentTarget: element,
    propertyName: 'opacity',
  }

  function setupHandler(key: string, settleExit: (key: string) => void) {
    return renderHook(() => useSettleOnTransitionEnd(key, settleExit), {
      wrapper: StrictMode,
    })
  }

  it('settles when the own opacity transition ends', () => {
    const settleExit = vi.fn()
    const { result } = setupHandler('a', settleExit)

    result.current(opacityEnd as never)
    expect(settleExit).toHaveBeenCalledWith('a')
  })

  it('ignores bubbled events and other properties', () => {
    const settleExit = vi.fn()
    const { result } = setupHandler('a', settleExit)

    result.current({ ...opacityEnd, target: {} as EventTarget } as never)
    result.current({ ...opacityEnd, propertyName: 'transform' } as never)
    expect(settleExit).not.toHaveBeenCalled()
  })
})
