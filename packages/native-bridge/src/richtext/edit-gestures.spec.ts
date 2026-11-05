import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  listenForDoubleClicks,
  listenForLongPresses,
  type PressSession,
} from './edit-gestures.js'

const AT = { x: 100, y: 100 }

function dispatch(
  target: EventTarget,
  type: string,
  { pointerType = 'touch', pointerId = 1, isPrimary = true, point = AT } = {},
) {
  const event = Object.assign(new Event(type), {
    pointerType,
    pointerId,
    isPrimary,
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

  function setup(holds = true, pageScale = () => 1) {
    const target = new EventTarget()
    const session: PressSession = { ready: vi.fn(), end: vi.fn() }
    const hold = vi.fn(() => (holds ? session : null))
    const stop = listenForLongPresses(element(target), hold, pageScale)
    return { target, hold, session, stop }
  }

  it('holds, gets ready and edits once a finger held still lifts', () => {
    const { target, hold, session, stop } = setup()
    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(249)
    expect(hold).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(hold).toHaveBeenCalledExactlyOnceWith(AT)
    vi.advanceTimersByTime(450)
    expect(session.ready).toHaveBeenCalledOnce()
    dispatch(target, 'pointerup')
    expect(session.end).toHaveBeenCalledExactlyOnceWith(true)
    stop()
  })

  it('ends without editing a press lifted before it got ready', () => {
    const { target, session, stop } = setup()
    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(300)
    dispatch(target, 'pointerup')
    vi.advanceTimersByTime(1000)
    expect(session.end).toHaveBeenCalledExactlyOnceWith(false)
    expect(session.ready).not.toHaveBeenCalled()
    stop()
  })

  it('lets a tap and a press on nothing go', () => {
    const { target, hold, session, stop } = setup(false)
    dispatch(target, 'pointerdown')
    dispatch(target, 'pointerup')
    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(1000)
    dispatch(target, 'pointerup')
    expect(hold).toHaveBeenCalledOnce()
    expect(session.ready).not.toHaveBeenCalled()
    expect(session.end).not.toHaveBeenCalled()
    stop()
  })

  it('ends without editing when the finger moves, another lands or the touch is cancelled', () => {
    const { target, session, stop } = setup()
    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(300)
    dispatch(target, 'pointermove', { point: { x: 105, y: 105 } })
    expect(session.end).not.toHaveBeenCalled()
    dispatch(target, 'pointermove', { point: { x: 120, y: 100 } })
    expect(session.end).toHaveBeenLastCalledWith(false)
    dispatch(target, 'pointerup')

    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(300)
    dispatch(target, 'pointerdown', { pointerId: 2, isPrimary: false })
    expect(session.end).toHaveBeenCalledTimes(2)
    vi.advanceTimersByTime(1000)
    dispatch(target, 'pointerup', { pointerId: 2, isPrimary: false })
    dispatch(target, 'pointerup')

    dispatch(target, 'pointerdown')
    vi.advanceTimersByTime(800)
    dispatch(target, 'pointercancel')
    expect(session.end).toHaveBeenCalledTimes(3)
    expect(session.end).not.toHaveBeenCalledWith(true)
    stop()
  })

  it('measures the slop and holds the point in web view coordinates while the page scale changes', () => {
    let pageScale = 0.25
    const { target, hold, session, stop } = setup(true, () => pageScale)
    dispatch(target, 'pointerdown')
    dispatch(target, 'pointermove', { point: { x: 120, y: 100 } })
    pageScale = 0.5
    vi.advanceTimersByTime(250)
    expect(hold).toHaveBeenCalledExactlyOnceWith({ x: 50, y: 50 })
    expect(session.end).not.toHaveBeenCalled()
    dispatch(target, 'pointermove', { point: { x: 72, y: 50 } })
    expect(session.end).toHaveBeenLastCalledWith(false)
    stop()
  })

  it('ignores the mouse and ends a held press when stopped', () => {
    const { target, hold, session, stop } = setup()
    dispatch(target, 'pointerdown', { pointerType: 'mouse' })
    vi.advanceTimersByTime(1000)
    expect(hold).not.toHaveBeenCalled()

    dispatch(target, 'pointerdown', { pointerType: 'pen', pointerId: 3 })
    vi.advanceTimersByTime(300)
    stop()
    expect(session.end).toHaveBeenCalledExactlyOnceWith(false)
  })

  it('listens passively, so it never holds back a gesture', () => {
    const target = new EventTarget()
    const listen = vi.spyOn(target, 'addEventListener')
    const stop = listenForLongPresses(
      element(target),
      () => null,
      () => 1,
    )
    expect(listen.mock.calls.map(([, , options]) => options)).toEqual(
      Array.from({ length: 4 }, () =>
        expect.objectContaining({ passive: true }),
      ),
    )
    stop()
  })
})
