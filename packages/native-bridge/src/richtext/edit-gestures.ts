import type { Point } from '#protocol'

const HOLD_MS = 250
const READY_MS = 450
const PRESS_SLOP = 10

/** What a long press with touch or a pen reports, in web view coordinates. */
export interface LongPressHandlers {
  /** The press held still; true when it holds something, which lets it get ready. */
  hold(point: Point): boolean
  /** The press held on long enough that lifting acts. */
  ready(): void
  /** The press lifted once ready. */
  release(): void
  /** A press that held something moved, lifted early or got a second finger. */
  cancel(): void
}

interface Press {
  pointerId: number
  point: Point
  held: boolean
  ready: boolean
  timer: ReturnType<typeof setTimeout>
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function pointOf(event: MouseEvent): Point {
  return { x: event.clientX, y: event.clientY }
}

function passiveListeners(target: HTMLElement) {
  const controller = new AbortController()
  const on = <K extends keyof HTMLElementEventMap>(
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
  ) =>
    target.addEventListener(type, listener, {
      signal: controller.signal,
      passive: true,
    })
  return { on, stop: () => controller.abort() }
}

/** Calls `onDoubleClick` with the point of a double click with a mouse, not of one a double tap emulates. Returns the stop. */
export function listenForDoubleClicks(
  target: HTMLElement,
  onDoubleClick: (point: Point) => void,
) {
  const { on, stop } = passiveListeners(target)
  let pointerType = 'mouse'
  on('pointerdown', (event) => {
    pointerType = event.pointerType
  })
  on('dblclick', (event) => {
    if (pointerType === 'mouse') onDoubleClick(pointOf(event))
  })
  return stop
}

/** Follows long presses with touch or a pen: one finger held still holds, then gets ready, and lifting then releases. Returns the stop. */
export function listenForLongPresses(
  target: HTMLElement,
  handlers: LongPressHandlers,
) {
  const { on, stop } = passiveListeners(target)
  const down = new Set<number>()
  let press: Press | null = null
  const end = (lifted: boolean) => {
    if (!press) return
    clearTimeout(press.timer)
    const { held, ready } = press
    press = null
    if (lifted && ready) handlers.release()
    else if (held) handlers.cancel()
  }
  const getReady = (current: Press) => {
    current.ready = true
    handlers.ready()
  }
  const hold = (current: Press) => {
    current.held = handlers.hold(current.point)
    if (current.held) current.timer = setTimeout(getReady, READY_MS, current)
    else press = null
  }
  on('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return
    down.add(event.pointerId)
    if (down.size > 1) return end(false)
    press = {
      pointerId: event.pointerId,
      point: pointOf(event),
      held: false,
      ready: false,
      timer: setTimeout(() => press && hold(press), HOLD_MS),
    }
  })
  on('pointermove', (event) => {
    if (press?.pointerId !== event.pointerId) return
    if (distance(press.point, pointOf(event)) > PRESS_SLOP) end(false)
  })
  const lift = (lifted: boolean) => (event: PointerEvent) => {
    down.delete(event.pointerId)
    if (press?.pointerId === event.pointerId) end(lifted)
  }
  on('pointerup', lift(true))
  on('pointercancel', lift(false))
  return () => {
    end(false)
    stop()
  }
}
