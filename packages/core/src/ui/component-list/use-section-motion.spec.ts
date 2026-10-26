import type { VirtualItem, Virtualizer } from '@tanstack/react-virtual'

import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { ComponentListSection } from './component-list-rows.js'

import {
  type ListMotion,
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
  [546, 706],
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

function closingOpen(anchor = 0, scrollTop = 0): ListMotion {
  return { category: 'open', closing: true, anchor, scrollTop, moving: OPEN }
}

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

function fakeVirtualizer({
  scrollOffset = 0,
  scrollTop = scrollOffset,
}: { scrollOffset?: number; scrollTop?: number } = {}) {
  const scrollElement = { scrollTop }
  return {
    measurementsCache: lazyMeasurements(MEASUREMENTS),
    getVirtualItems: () => MEASUREMENTS.slice(0, 2),
    scrollElement,
    scrollOffset,
    scrollRect: { width: 300, height: 150 },
    scrollToOffset: vi.fn((offset: number) => {
      scrollElement.scrollTop = offset
    }),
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
    expect(renderedRows(virtualizer, null)).toEqual(MEASUREMENTS.slice(0, 2))
  })

  it('adds the rows after the moving section that slide into view', () => {
    const rows = renderedRows(fakeVirtualizer(), closingOpen())
    expect(rows.map((row) => row.index)).toEqual([0, 1, 3, 4])
  })

  it('renders the anchored rows below the viewport and drops those held above it', () => {
    const rows = renderedRows(fakeVirtualizer(), closingOpen(160))
    expect(rows.map((row) => row.index)).toEqual([0, 2, 3, 4])
  })

  it('measures from where the list is scrolled while the virtualizer lags', () => {
    const virtualizer = fakeVirtualizer({ scrollOffset: 120, scrollTop: 0 })
    const rows = renderedRows(virtualizer, closingOpen(120, 0))
    expect(rows.map((row) => row.index)).toEqual([0, 1, 2, 3, 4])
  })
})

describe('sectionMotion', () => {
  it('leaves sections alone without a motion or before the moving one', () => {
    const closingClosed = {
      ...closingOpen(),
      category: 'closed',
      moving: CLOSED,
    }
    expect(sectionMotion(OPEN, null)).toEqual({ collapsed: false })
    expect(sectionMotion(OPEN, closingClosed)).toEqual({ collapsed: false })
  })

  it('resizes the moving section and shows it collapsed while closing', () => {
    expect(sectionMotion(OPEN, closingOpen())).toEqual({
      role: 'resize',
      collapsed: true,
    })
  })

  it('slides the sections after the moving one', () => {
    expect(sectionMotion(CLOSED, closingOpen())).toEqual({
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
    expect(result.current.motion?.moving).toBe(OPEN)
    expect(result.current.motion?.closing).toBe(true)
    expect(list.style.getPropertyValue('--section-shift')).toBe('-312px')
    expect(onToggle).not.toHaveBeenCalled()

    await act(async () => finish())
    expect(onToggle).toHaveBeenCalledWith('open')
    expect(result.current.motion).toBeNull()
    expect(list.style.getPropertyValue('--section-shift')).toBe('')
  })

  it('expands at once and animates the shift back to zero', () => {
    const { transition } = deferredTransition()
    const { result, onToggle, list } = setup({ animations: [transition] })

    act(() => result.current.toggle('closed'))
    expect(onToggle).toHaveBeenCalledWith('closed')
    expect(result.current.motion?.moving).toBe(CLOSED)
    expect(result.current.motion?.closing).toBe(false)
    expect(list.style.getPropertyValue('--section-shift')).toBe('0px')
  })

  it('reverses a running collapse without collapsing', async () => {
    const { transition, finish } = deferredTransition()
    const { result, onToggle } = setup({ animations: [transition] })

    act(() => result.current.toggle('open'))
    act(() => result.current.toggle('open'))
    expect(result.current.motion?.closing).toBe(false)

    await act(async () => finish())
    expect(onToggle).not.toHaveBeenCalled()
    expect(result.current.motion).toBeNull()
  })

  it('settles a running collapse before toggling another section', () => {
    const { transition } = deferredTransition()
    const { result, onToggle } = setup({ animations: [transition] })

    act(() => result.current.toggle('open'))
    act(() => result.current.toggle('closed'))
    expect(onToggle.mock.calls).toEqual([['open'], ['closed']])
    expect(result.current.motion).toBeNull()
  })
})

describe('useSectionMotion below a stuck header', () => {
  it('scrolls back to the header and collapses from there', async () => {
    const { transition, finish } = deferredTransition()
    const virtualizer = fakeVirtualizer({ scrollOffset: 120 })
    const { result, onToggle, list } = setup({
      virtualizer,
      animations: [transition],
    })

    act(() => result.current.toggle('open'))
    expect(virtualizer.scrollToOffset).toHaveBeenCalledWith(0)
    expect(result.current.motion).toMatchObject({ anchor: 120, scrollTop: 0 })
    expect(list.style.getPropertyValue('--section-shift')).toBe('-312px')
    expect(list.style.getPropertyValue('--section-anchor')).toBe('120px')
    expect(onToggle).not.toHaveBeenCalled()

    await act(async () => finish())
    expect(onToggle).toHaveBeenCalledWith('open')
    expect(virtualizer.scrollToOffset).toHaveBeenCalledOnce()
    expect(list.style.getPropertyValue('--section-anchor')).toBe('')
  })

  it('scrolls back to where it was when the collapse reverses', async () => {
    const { transition, finish } = deferredTransition()
    const virtualizer = fakeVirtualizer({ scrollOffset: 120 })
    const { result, onToggle, list } = setup({
      virtualizer,
      animations: [transition],
    })

    act(() => result.current.toggle('open'))
    act(() => result.current.toggle('open'))
    expect(list.style.getPropertyValue('--section-shift')).toBe('-120px')
    expect(list.style.getPropertyValue('--section-anchor')).toBe('120px')

    await act(async () => finish())
    expect(onToggle).not.toHaveBeenCalled()
    expect(virtualizer.scrollToOffset).toHaveBeenLastCalledWith(120)
    expect(list.style.getPropertyValue('--section-anchor')).toBe('')
  })

  it('keeps what the user scrolled while a reversed collapse runs', async () => {
    const { transition, finish } = deferredTransition()
    const virtualizer = fakeVirtualizer({ scrollOffset: 120 })
    const { result } = setup({ virtualizer, animations: [transition] })

    act(() => result.current.toggle('open'))
    virtualizer.scrollToOffset(40)
    act(() => result.current.toggle('open'))

    await act(async () => finish())
    expect(virtualizer.scrollToOffset).toHaveBeenLastCalledWith(160)
  })

  it('holds no more than the items when only the header is left in view', () => {
    const virtualizer = fakeVirtualizer({ scrollOffset: 340 })
    const { result } = setup({ virtualizer, animations: [] })

    act(() => result.current.toggle('open'))
    expect(virtualizer.scrollToOffset).toHaveBeenCalledWith(28)
  })
})

describe('useSectionMotion applying at once', () => {
  it('collapses below a stuck header at once without a transition', () => {
    const virtualizer = fakeVirtualizer({ scrollOffset: 120 })
    const { result, onToggle } = setup({ virtualizer })

    act(() => result.current.toggle('open'))
    expect(virtualizer.scrollToOffset).toHaveBeenCalledExactlyOnceWith(0)
    expect(onToggle).toHaveBeenCalledWith('open')
    expect(result.current.motion).toBeNull()
  })

  it('settles at once without a running transition', () => {
    const { result, onToggle } = setup()

    act(() => result.current.toggle('open'))
    expect(onToggle).toHaveBeenCalledWith('open')
    expect(result.current.motion).toBeNull()
  })
})
