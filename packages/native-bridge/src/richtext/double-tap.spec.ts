import { describe, expect, it, vi } from 'vitest'

import { createTapDetector, listenForDoubleTaps } from './double-tap.js'

const AT = { x: 100, y: 100 }

function tap(
  taps: ReturnType<typeof createTapDetector>,
  time: number,
  point = AT,
  pointerId = 1,
) {
  taps.down(pointerId, point)
  return taps.up(pointerId, point, time)
}

describe('createTapDetector', () => {
  it('completes a double tap close in time and place', () => {
    const taps = createTapDetector()
    expect(tap(taps, 0)).toBe(false)
    expect(tap(taps, 200, { x: 110, y: 105 })).toBe(true)
  })

  it('starts over after a double tap', () => {
    const taps = createTapDetector()
    tap(taps, 0)
    tap(taps, 100)
    expect(tap(taps, 200)).toBe(false)
  })

  it('takes a late or distant second tap as a first one', () => {
    const taps = createTapDetector()
    tap(taps, 0)
    expect(tap(taps, 500)).toBe(false)
    expect(tap(taps, 600, { x: 200, y: 100 })).toBe(false)
    expect(tap(taps, 700, { x: 200, y: 100 })).toBe(true)
  })

  it('ignores drags', () => {
    const taps = createTapDetector()
    tap(taps, 0)
    taps.down(1, AT)
    expect(taps.up(1, { x: 140, y: 100 }, 100)).toBe(false)
    expect(tap(taps, 200)).toBe(false)
  })

  it('ignores pinches until every finger lifted', () => {
    const taps = createTapDetector()
    tap(taps, 0)
    taps.down(1, AT)
    taps.down(2, { x: 200, y: 200 })
    expect(taps.up(1, AT, 100)).toBe(false)
    expect(taps.up(2, { x: 200, y: 200 }, 110)).toBe(false)
    expect(tap(taps, 200)).toBe(false)
    expect(tap(taps, 300)).toBe(true)
  })

  it('forgets cancelled and unknown pointers', () => {
    const taps = createTapDetector()
    taps.down(1, AT)
    taps.cancel(1)
    expect(taps.up(1, AT, 0)).toBe(false)
    expect(taps.up(9, AT, 10)).toBe(false)
  })
})

describe('listenForDoubleTaps', () => {
  function dispatch(target: EventTarget, type: string, pointerType: string) {
    const event = Object.assign(new Event(type), {
      pointerType,
      pointerId: 1,
      clientX: AT.x,
      clientY: AT.y,
    })
    target.dispatchEvent(event)
  }

  it('takes a double tap once, not again as the double click it emulates', () => {
    const target = new EventTarget()
    const onDoubleTap = vi.fn()
    const stop = listenForDoubleTaps(
      target as unknown as HTMLElement,
      onDoubleTap,
    )
    for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup'])
      dispatch(target, type, 'touch')
    dispatch(target, 'dblclick', 'touch')
    expect(onDoubleTap).toHaveBeenCalledExactlyOnceWith(AT)

    dispatch(target, 'pointerdown', 'mouse')
    dispatch(target, 'dblclick', 'mouse')
    expect(onDoubleTap).toHaveBeenCalledTimes(2)
    stop()
  })

  it('listens passively, so it never holds back a gesture', () => {
    const target = new EventTarget()
    const listen = vi.spyOn(target, 'addEventListener')
    const stop = listenForDoubleTaps(target as unknown as HTMLElement, vi.fn())
    expect(
      listen.mock.calls.map(([type, , options]) => [type, options]),
    ).toEqual(
      ['pointerdown', 'pointercancel', 'pointerup', 'dblclick'].map((type) => [
        type,
        expect.objectContaining({ passive: true }),
      ]),
    )
    stop()
  })
})
