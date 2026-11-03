import type { Point } from '#protocol'

const TAP_SLOP = 10
const DOUBLE_TAP_MS = 400
const DOUBLE_TAP_DISTANCE = 30

function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Tells taps from drags and pinches, and a second tap close in time and place to the first from a new one. */
export function createTapDetector() {
  const pressed = new Map<number, Point>()
  let multiTouch = false
  let last: { point: Point; time: number } | null = null
  const repeats = (point: Point, time: number) =>
    last !== null &&
    time - last.time < DOUBLE_TAP_MS &&
    distance(last.point, point) < DOUBLE_TAP_DISTANCE
  return {
    down(pointerId: number, point: Point) {
      pressed.set(pointerId, point)
      multiTouch = pressed.size > 1
    },
    cancel(pointerId: number) {
      pressed.delete(pointerId)
    },
    up(pointerId: number, point: Point, time: number) {
      const start = pressed.get(pointerId)
      pressed.delete(pointerId)
      if (!start) return false
      if (multiTouch || distance(start, point) > TAP_SLOP) {
        last = null
        if (pressed.size === 0) multiTouch = false
        return false
      }
      const repeated = repeats(point, time)
      last = repeated ? null : { point, time }
      return repeated
    },
  }
}

function pointOf(event: MouseEvent): Point {
  return { x: event.clientX, y: event.clientY }
}

/** Calls `onDoubleTap` with the point of a double tap with touch or a pen, or of a double click with a mouse, not of the one a double tap emulates; listens passively, so it never holds back native's gestures. Returns the stop. */
export function listenForDoubleTaps(
  target: HTMLElement,
  onDoubleTap: (point: Point) => void,
) {
  const taps = createTapDetector()
  const controller = new AbortController()
  const options = { signal: controller.signal, passive: true }
  let pointerType = 'mouse'
  target.addEventListener(
    'pointerdown',
    (event) => {
      pointerType = event.pointerType
      if (pointerType !== 'mouse') taps.down(event.pointerId, pointOf(event))
    },
    options,
  )
  target.addEventListener(
    'pointercancel',
    (event) => taps.cancel(event.pointerId),
    options,
  )
  target.addEventListener(
    'pointerup',
    (event) => {
      if (taps.up(event.pointerId, pointOf(event), event.timeStamp)) {
        onDoubleTap(pointOf(event))
      }
    },
    options,
  )
  target.addEventListener(
    'dblclick',
    (event) => {
      if (pointerType === 'mouse') onDoubleTap(pointOf(event))
    },
    options,
  )
  return () => controller.abort()
}
