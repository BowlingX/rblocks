import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useCanvasGestures } from '../useCanvasGestures.js'

function setup() {
  const canvas = document.createElement('div')
  document.body.append(canvas)
  const cancelAnimationRef = { current: vi.fn() }
  renderHook(() =>
    useCanvasGestures({
      canvasRef: { current: canvas },
      cancelAnimationRef,
      onChange: vi.fn(),
      initialX: 0,
      initialY: 0,
      initialScale: 1,
      minZoom: 0.1,
      maxZoom: 10,
    }),
  )
  return { canvas, cancelAnimationRef }
}

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})

describe('useCanvasGestures animation cancellation', () => {
  it('cancels on wheel pan', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40 }),
    )

    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(1)
  })

  it('cancels on ctrl-wheel zoom', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: 40,
        ctrlKey: true,
      }),
    )

    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(1)
  })

  it('cancels on gesturestart and gesturechange', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      Object.assign(new Event('gesturestart', { cancelable: true }), {
        scale: 1,
        clientX: 10,
        clientY: 10,
      }),
    )
    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(1)

    canvas.dispatchEvent(
      Object.assign(new Event('gesturechange', { cancelable: true }), {
        scale: 1.2,
      }),
    )
    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(2)
  })

  it('cancels on two-finger touchstart and touchmove', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      Object.assign(new Event('touchstart', { cancelable: true }), {
        touches: [
          { clientX: 0, clientY: 0 },
          { clientX: 100, clientY: 100 },
        ],
      }),
    )
    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(1)

    canvas.dispatchEvent(
      Object.assign(new Event('touchmove', { cancelable: true }), {
        touches: [
          { clientX: 10, clientY: 10 },
          { clientX: 90, clientY: 90 },
        ],
      }),
    )
    expect(cancelAnimationRef.current).toHaveBeenCalledTimes(2)
  })

  it('does not cancel on a one-finger touchstart', () => {
    const { canvas, cancelAnimationRef } = setup()

    canvas.dispatchEvent(
      Object.assign(new Event('touchstart', { cancelable: true }), {
        touches: [{ clientX: 10, clientY: 10 }],
      }),
    )

    expect(cancelAnimationRef.current).not.toHaveBeenCalled()
  })
})

describe('something in the canvas that scrolls sideways', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  /** 300 wide inside 100, in the middle of its way. */
  function setupScroller(style = 'overflow-x: auto') {
    const { canvas } = setup()
    canvas.innerHTML = `<div style="${style}"><p></p></div>`
    const scroller = canvas.firstElementChild as HTMLElement
    Object.defineProperties(scroller, {
      scrollWidth: { value: 300 },
      clientWidth: { value: 100 },
      scrollLeft: { value: 100, writable: true },
    })
    return { scroller, inner: scroller.firstElementChild! }
  }

  /** Whether the canvas took the event. */
  function wheel(target: Element, init: WheelEventInit) {
    vi.advanceTimersByTime(16)
    return !target.dispatchEvent(
      new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init }),
    )
  }

  const nextGesture = () => vi.advanceTimersByTime(1000)

  function swipe(target: Element, ...points: [number, number][]) {
    const send = (type: string, [clientX, clientY]: [number, number]) =>
      !target.dispatchEvent(
        Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
          touches: [{ clientX, clientY }],
        }),
      )
    send('touchstart', points[0]!)
    return points.slice(1).map((point) => send('touchmove', point))
  }

  it('keeps the gestures that go its way', () => {
    const { inner } = setupScroller()
    expect(wheel(inner, { deltaX: 40, deltaY: 5 })).toBe(false)
    nextGesture()
    expect(wheel(inner, { deltaX: 5, deltaY: 40 })).toBe(true)
    nextGesture()
    expect(wheel(inner, { deltaX: 40, ctrlKey: true })).toBe(true)
  })

  it('leaves the canvas those it has no way left for', () => {
    const { scroller, inner } = setupScroller()
    scroller.scrollLeft = 200
    expect(wheel(inner, { deltaX: 40 })).toBe(true)
    nextGesture()
    expect(wheel(inner, { deltaX: -40 })).toBe(false)
  })

  it('scrolls to negative places right to left', () => {
    const { scroller, inner } = setupScroller(
      'overflow-x: auto; direction: rtl',
    )
    scroller.scrollLeft = -200
    expect(wheel(inner, { deltaX: -40 })).toBe(true)
    nextGesture()
    expect(wheel(inner, { deltaX: 40 })).toBe(false)
  })

  it('leaves the canvas those over something that hides what does not fit', () => {
    const { inner } = setupScroller('overflow-x: hidden')
    expect(wheel(inner, { deltaX: 40 })).toBe(true)
  })

  it('has a gesture to the end once it started it', () => {
    const { scroller, inner } = setupScroller()
    expect(wheel(inner, { deltaX: 40 })).toBe(false)
    scroller.scrollLeft = 200
    expect(wheel(inner, { deltaX: 40 })).toBe(false)
    expect(wheel(inner, { deltaY: 3 })).toBe(false)
  })

  it('gives up a gesture that goes on up or down, or beside it', () => {
    const { scroller, inner } = setupScroller()
    expect(wheel(inner, { deltaX: 40 })).toBe(false)
    expect(wheel(inner, { deltaX: 4, deltaY: 40 })).toBe(true)
    nextGesture()
    expect(wheel(inner, { deltaX: 40 })).toBe(false)
    expect(wheel(scroller.parentElement!, { deltaX: 40 })).toBe(true)
  })

  it('takes no gesture over from the canvas', () => {
    const { inner } = setupScroller()
    expect(wheel(inner, { deltaY: 40 })).toBe(true)
    expect(wheel(inner, { deltaX: 40 })).toBe(true)
  })

  it('follows a finger that sets out sideways', () => {
    const { inner } = setupScroller()
    expect(swipe(inner, [50, 50], [40, 51], [30, 80])).toEqual([false, false])
    expect(swipe(inner, [50, 50], [51, 60], [20, 60])).toEqual([true, true])
  })

  it('waits for the direction of a finger that sets out slowly', () => {
    const { inner } = setupScroller()
    expect(swipe(inner, [50, 50], [50, 51], [40, 52], [30, 80])).toEqual([
      false,
      false,
      false,
    ])
    expect(swipe(inner, [50, 50], [50, 51], [51, 60])).toEqual([false, true])
  })
})
