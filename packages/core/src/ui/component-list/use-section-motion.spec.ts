import type { VirtualItem, Virtualizer } from '@tanstack/react-virtual'

import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { ComponentListSection } from './component-list-rows.js'

import {
  renderedRows,
  sectionMotion,
  useSectionMotion,
} from './use-section-motion.js'

const BOUNDS: [number, number][] = [
  [0, 37],
  [37, 189],
  [189, 349],
  [349, 386],
  [386, 546],
]

const MEASUREMENTS: VirtualItem[] = BOUNDS.map(([start, end], index) => ({
  index,
  start,
  end,
  size: end - start,
  key: index,
  lane: 0,
}))

const OPEN: ComponentListSection = {
  category: 'open',
  count: 2,
  collapsed: false,
  headerRow: 0,
}

const CLOSED: ComponentListSection = {
  category: 'closed',
  count: 1,
  collapsed: true,
  headerRow: 3,
}

const SECTIONS = [OPEN, CLOSED]

function lazyMeasurements(items: readonly VirtualItem[]) {
  const holes: VirtualItem[] = []
  holes.length = items.length
  return new Proxy(holes, {
    get(target, prop, receiver) {
      if (typeof prop === 'string' && /^\d+$/u.test(prop)) {
        return items[Number(prop)]
      }
      return Reflect.get(target, prop, receiver)
    },
  })
}

function fakeVirtualizer({ scrollOffset = 0 } = {}) {
  return {
    measurementsCache: lazyMeasurements(MEASUREMENTS),
    getVirtualItems: () => MEASUREMENTS.slice(0, 2),
    scrollOffset,
    scrollRect: { width: 300, height: 300 },
    scrollToOffset: vi.fn(),
  } as unknown as Virtualizer<HTMLDivElement, Element>
}

function deferredTransition() {
  const { promise: finished, resolve: finish } = Promise.withResolvers<void>()
  const transition = { transitionProperty: '--section-shift', finished }
  return { transition: transition as unknown as Animation, finish }
}

function setup({
  virtualizer = fakeVirtualizer(),
  animations,
}: {
  virtualizer?: Virtualizer<HTMLDivElement, Element>
  animations?: Animation[]
} = {}) {
  const onToggle = vi.fn()
  const list = document.createElement('div')
  if (animations) list.getAnimations = () => animations
  const hook = renderHook(() =>
    useSectionMotion({ virtualizer, sections: SECTIONS, onToggle }),
  )
  hook.result.current.listRef.current = list
  return { ...hook, onToggle, list }
}

describe('renderedRows', () => {
  it('passes the virtual rows through without a moving section', () => {
    const virtualizer = fakeVirtualizer()
    expect(renderedRows(virtualizer)).toEqual(MEASUREMENTS.slice(0, 2))
  })

  it('adds the rows after the moving section that slide into view', () => {
    const rows = renderedRows(fakeVirtualizer(), OPEN)
    expect(rows.map((row) => row.index)).toEqual([0, 1, 3, 4])
  })
})

describe('sectionMotion', () => {
  it('leaves sections alone without a motion or before the moving one', () => {
    expect(sectionMotion(OPEN, undefined, false)).toEqual({ collapsed: false })
    expect(sectionMotion(OPEN, CLOSED, false)).toEqual({ collapsed: false })
  })

  it('resizes the moving section and shows it collapsed while closing', () => {
    expect(sectionMotion(OPEN, OPEN, true)).toEqual({
      role: 'resize',
      collapsed: true,
    })
  })

  it('slides the sections after the moving one', () => {
    expect(sectionMotion(CLOSED, OPEN, true)).toEqual({
      role: 'shift',
      collapsed: true,
    })
  })
})

describe('useSectionMotion with a running transition', () => {
  it('keeps a collapsing section until its transition ends', async () => {
    const { transition, finish } = deferredTransition()
    const { result, onToggle, list } = setup({ animations: [transition] })

    act(() => result.current.toggle('open'))
    expect(result.current.moving).toBe(OPEN)
    expect(result.current.closing).toBe(true)
    expect(list.style.getPropertyValue('--section-shift')).toBe('-312px')
    expect(onToggle).not.toHaveBeenCalled()

    await act(async () => finish())
    expect(onToggle).toHaveBeenCalledWith('open')
    expect(result.current.moving).toBeUndefined()
    expect(list.style.getPropertyValue('--section-shift')).toBe('')
  })

  it('expands at once and animates the shift back to zero', () => {
    const { transition } = deferredTransition()
    const { result, onToggle, list } = setup({ animations: [transition] })

    act(() => result.current.toggle('closed'))
    expect(onToggle).toHaveBeenCalledWith('closed')
    expect(result.current.moving).toBe(CLOSED)
    expect(result.current.closing).toBe(false)
    expect(list.style.getPropertyValue('--section-shift')).toBe('0px')
  })

  it('reverses a running collapse without collapsing', async () => {
    const { transition, finish } = deferredTransition()
    const { result, onToggle } = setup({ animations: [transition] })

    act(() => result.current.toggle('open'))
    act(() => result.current.toggle('open'))
    expect(result.current.closing).toBe(false)

    await act(async () => finish())
    expect(onToggle).not.toHaveBeenCalled()
    expect(result.current.moving).toBeUndefined()
  })

  it('settles a running collapse before toggling another section', () => {
    const { transition } = deferredTransition()
    const { result, onToggle } = setup({ animations: [transition] })

    act(() => result.current.toggle('open'))
    act(() => result.current.toggle('closed'))
    expect(onToggle.mock.calls).toEqual([['open'], ['closed']])
    expect(result.current.moving).toBeUndefined()
  })
})

describe('useSectionMotion applying at once', () => {
  it('collapses a stuck header at once and scrolls back to it', () => {
    const virtualizer = fakeVirtualizer({ scrollOffset: 120 })
    const { result, onToggle } = setup({ virtualizer })

    act(() => result.current.toggle('open'))
    expect(virtualizer.scrollToOffset).toHaveBeenCalledWith(0)
    expect(onToggle).toHaveBeenCalledWith('open')
    expect(result.current.moving).toBeUndefined()
  })

  it('settles at once without a running transition', () => {
    const { result, onToggle } = setup()

    act(() => result.current.toggle('open'))
    expect(onToggle).toHaveBeenCalledWith('open')
    expect(result.current.moving).toBeUndefined()
  })
})
