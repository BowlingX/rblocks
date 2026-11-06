import type { Point } from '#protocol'

import { passiveListeners, pointOf } from '#canvas/passive-listeners.js'

const HOLD_MS = 250
const READY_MS = 450
const PRESS_SLOP = 10

export const LONG_PRESS_MS = HOLD_MS + READY_MS

export interface PressSession {
  ready(): void
  end(edit: boolean): void
}

interface Press {
  pointerId: number
  point: Point
  timer: ReturnType<typeof setTimeout>
  session: PressSession | null
  ready: boolean
}

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function screenDistance(a: Point, b: Point) {
  return distance(a, b) * (globalThis.visualViewport?.scale ?? 1)
}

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

/** Holds a press until it is ready to edit; `hold` gets the point in the page's client coordinates. */
export function listenForLongPresses(
  target: HTMLElement,
  hold: (point: Point) => PressSession | null,
) {
  const { on, stop } = passiveListeners(target)
  let press: Press | null = null
  const end = (lifted: boolean) => {
    if (!press) return
    clearTimeout(press.timer)
    const { session, ready } = press
    press = null
    session?.end(lifted && ready)
  }
  const start = (pointerId: number, point: Point) => {
    const current: Press = {
      pointerId,
      point,
      session: null,
      ready: false,
      timer: setTimeout(() => {
        current.session = hold(point)
        if (current.session) {
          current.timer = setTimeout(getReady, READY_MS)
        } else {
          press = null
        }
      }, HOLD_MS),
    }
    const getReady = () => {
      current.ready = true
      current.session?.ready()
    }
    press = current
  }
  on('pointerdown', (event) => {
    if (event.pointerType === 'mouse') return
    end(false)
    if (event.isPrimary) start(event.pointerId, pointOf(event))
  })
  on('pointermove', (event) => {
    if (press?.pointerId !== event.pointerId) return
    if (screenDistance(press.point, pointOf(event)) > PRESS_SLOP) end(false)
  })
  const lift = (lifted: boolean) => (event: PointerEvent) => {
    if (press?.pointerId === event.pointerId) end(lifted)
  }
  on('pointerup', lift(true))
  on('pointercancel', lift(false))
  return () => {
    end(false)
    stop()
  }
}
