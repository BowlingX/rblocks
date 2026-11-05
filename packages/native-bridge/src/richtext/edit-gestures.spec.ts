import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  listenForDoubleClicks,
  listenForLongPresses,
  type LongPressHandlers,
} from './edit-gestures.js'

const AT = { x: 100, y: 100 }

function dispatch(
  target: EventTarget,
  type: string,
  { pointerType = 'touch', pointerId = 1, point = AT } = {},
) {
  const event = Object.assign(new Event(type), {
    pointerType,
    pointerId,
    clientX: point.x,
    clientY: point.y,
  })
  target.dispatchEvent(event)
}

function element(target: EventTarget) {
  return target as unknown as HTMLElement
}

describe('listenForDoubleClicks', () => {
  it('takes a double click with a mouse, not one a double tap emulates', () => {
    const target = new EventTarget()
    const onDoubleClick = vi.fn()
    const stop = listenForDoubleClicks(element(target), onDoubleClick)
    dispatch(target, 'pointerdown')
    dispatch(target, 'dblclick')
    expect(onDoubleClick).not.toHaveBeenCalled()

    dispatch(target, 'pointerdown', { pointerType: 'mouse' })
    dispatch(target, 'dblclick', { pointerType: 'mouse' })
    expect(onDoubleClick).toHaveBeenCalledExactlyOnceWith(AT)
    stop()
  })
})

describe('listenForLongPresses', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function setup(holds = true) {
    const target = new EventTarget()
    const handlers: LongPressHandlers = {
      hold: vi.fn(() => holds),
      ready: vi.fn(),
      release: vi.fn(),
      cancel: vi.fn(),
    }
    const stop = listenForLongPresses(element(target), handlers)
    return { target, handlers, stop }
  }

  it('holds, gets ready and releases a finger held still', () => {
    const { target, handlers, stop } = setup()
    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(249)
    expect(handlers.hold).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(handlers.hold).toHaveBeenCalledExactlyOnceWith(AT)
    vi.advanceTimersByTime(450)
    expect(handlers.ready).toHaveBeenCalledOnce()
    dispatch(target, 'pointerup')
    expect(handlers.release).toHaveBeenCalledOnce()
    expect(handlers.cancel).not.toHaveBeenCalled()
    stop()
  })

  it('cancels a press lifted before it got ready', () => {
    const { target, handlers, stop } = setup()
    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(300)
    dispatch(target, 'pointerup')
    vi.advanceTimersByTime(1000)
    expect(handlers.cancel).toHaveBeenCalledOnce()
    expect(handlers.ready).not.toHaveBeenCalled()
    expect(handlers.release).not.toHaveBeenCalled()
    stop()
  })

  it('lets a tap and a press on nothing go without a call', () => {
    const { target, handlers, stop } = setup(false)
    dispatch(target, 'pointerdown')
    dispatch(target, 'pointerup')
    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(1000)
    dispatch(target, 'pointerup')
    expect(handlers.hold).toHaveBeenCalledOnce()
    expect(handlers.ready).not.toHaveBeenCalled()
    expect(handlers.cancel).not.toHaveBeenCalled()
    expect(handlers.release).not.toHaveBeenCalled()
    stop()
  })

  it('cancels when the finger moves, a second one lands or the touch is cancelled', () => {
    const { target, handlers, stop } = setup()
    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(300)
    dispatch(target, 'pointermove', { point: { x: 105, y: 105 } })
    expect(handlers.cancel).not.toHaveBeenCalled()
    dispatch(target, 'pointermove', { point: { x: 120, y: 100 } })
    expect(handlers.cancel).toHaveBeenCalledOnce()
    dispatch(target, 'pointerup')

    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(300)
    dispatch(target, 'pointerdown', { pointerId: 2 })
    expect(handlers.cancel).toHaveBeenCalledTimes(2)
    dispatch(target, 'pointerup', { pointerId: 2 })
    dispatch(target, 'pointerup')

    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(800)
    dispatch(target, 'pointercancel')
    expect(handlers.cancel).toHaveBeenCalledTimes(3)
    expect(handlers.release).not.toHaveBeenCalled()
    stop()
  })

  it('ignores the mouse and cancels a held press when stopped', () => {
    const { target, handlers, stop } = setup()
    dispatch(target, 'pointerdown', { pointerType: 'mouse' })
    vi.advanceTimersByTime(1000)
    expect(handlers.hold).not.toHaveBeenCalled()

    dispatch(target, 'pointerdown', { pointerType: 'pen', pointerId: 3 })
    vi.advanceTimersByTime(300)
    stop()
    expect(handlers.cancel).toHaveBeenCalledOnce()
  })

  it('listens passively, so it never holds back a gesture', () => {
    const target = new EventTarget()
    const listen = vi.spyOn(target, 'addEventListener')
    const stop = listenForLongPresses(element(target), {
      hold: () => false,
      ready: vi.fn(),
      release: vi.fn(),
      cancel: vi.fn(),
    })
    expect(listen.mock.calls.map(([, , options]) => options)).toEqual(
      Array.from({ length: 4 }, () =>
        expect.objectContaining({ passive: true }),
      ),
    )
    stop()
  })
})
