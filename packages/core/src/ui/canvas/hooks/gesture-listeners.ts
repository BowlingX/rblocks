import {
  type Transform,
  clamp,
  computePinchTransform,
  computeWheelScale,
  zoomAtPoint,
} from '../geometry.js'
import { isOverSidewaysScroller, sidewaysScroller } from './sideways-scroll.js'

type Point = { x: number; y: number }

/** Gesture state shared by every attachment of one canvas. */
export interface SharedGestureState {
  gesture: {
    startScale: number
    startTransform: Transform
    centerPoint: Point
  } | null
  pinch: { lastDistance: number; lastCenter: Point } | null
  touchPan: { lastX: number; lastY: number; hasMoved: boolean } | null
  wheel: { lastTime: number; ctrlHeld: boolean }
  /** What the running wheel gesture scrolls in the page; null while it moves the canvas. */
  scroll: { lastTime: number; inner: Element | null }
}

/** A wheel event this long after the last one starts a new gesture. */
const WHEEL_GESTURE_GAP = 150

/** How far a finger moves before its direction counts. */
const TOUCH_SLOP = 4

interface GestureCtx {
  shared: SharedGestureState
  /** Per-attachment, so a gesture leaking past detachment can't block wheel events on another attachment. */
  local: { isInGesture: boolean; lastTouchCenter: Point | null }
  signal: AbortSignal
  translate: (clientX: number, clientY: number) => Point
  singleTouchPan: boolean
  zoomLimits: { minZoom: number; maxZoom: number }
  canvasRect: () => DOMRect | undefined
  cancelAnimation: () => void
  getTransform: () => Transform
  setTransform: (next: Transform | ((prev: Transform) => Transform)) => void
}

type SafariGestureEvent = Event & {
  scale: number
  clientX: number
  clientY: number
}

export function createSharedGestureState(): SharedGestureState {
  return {
    gesture: null,
    pinch: null,
    touchPan: null,
    wheel: { lastTime: 0, ctrlHeld: false },
    scroll: { lastTime: -Infinity, inner: null },
  }
}

function zoomTo(
  ctx: GestureCtx,
  scaleAttempt: number,
  point: Point,
  base = ctx.getTransform(),
) {
  const { minZoom, maxZoom } = ctx.zoomLimits
  const scale = clamp(scaleAttempt, minZoom, maxZoom)
  ctx.setTransform(zoomAtPoint(base, scale, point.x, point.y))
}

function stopEvent(event: Event) {
  event.preventDefault()
  event.stopPropagation()
}

function firstTouch(ctx: GestureCtx, touches: TouchList) {
  return ctx.translate(touches[0]!.clientX, touches[0]!.clientY)
}

function twoFingerGeometry(ctx: GestureCtx, touches: TouchList) {
  const t1 = firstTouch(ctx, touches)
  const t2 = ctx.translate(touches[1]!.clientX, touches[1]!.clientY)
  return {
    distance: Math.hypot(t2.x - t1.x, t2.y - t1.y),
    center: { x: (t1.x + t2.x) / 2, y: (t1.y + t2.y) / 2 },
  }
}

function attachCtrlTracking(target: Document | HTMLElement, ctx: GestureCtx) {
  const { wheel } = ctx.shared
  const doc = target.ownerDocument ?? (target as Document)
  const trackCtrl = (e: KeyboardEvent | PointerEvent) => {
    wheel.ctrlHeld = e.ctrlKey
  }
  for (const type of ['keydown', 'keyup', 'pointermove'] as const) {
    doc.addEventListener(type, trackCtrl, {
      signal: ctx.signal,
      capture: true,
    })
  }
  doc.defaultView?.addEventListener(
    'blur',
    () => {
      wheel.ctrlHeld = false
    },
    { signal: ctx.signal },
  )
}

function startSafariGesture(event: SafariGestureEvent, ctx: GestureCtx) {
  stopEvent(event)
  ctx.local.isInGesture = true
  ctx.shared.touchPan = null
  ctx.cancelAnimation()
  const rect = ctx.canvasRect()
  if (!rect) return
  const translated = ctx.translate(event.clientX, event.clientY)
  ctx.shared.gesture = {
    startScale: event.scale,
    startTransform: { ...ctx.getTransform() },
    centerPoint: ctx.local.lastTouchCenter ?? {
      x: translated.x - rect.left,
      y: translated.y - rect.top,
    },
  }
}

function attachSafariGestures(target: Document | HTMLElement, ctx: GestureCtx) {
  const { signal } = ctx
  target.addEventListener(
    'touchstart',
    (e) => {
      const { touches } = e as TouchEvent
      const rect = touches.length === 2 ? ctx.canvasRect() : undefined
      if (!rect) return
      const { center } = twoFingerGeometry(ctx, touches)
      ctx.local.lastTouchCenter = {
        x: center.x - rect.left,
        y: center.y - rect.top,
      }
    },
    { signal, capture: true, passive: true },
  )
  target.addEventListener(
    'gesturestart',
    (e) => startSafariGesture(e as SafariGestureEvent, ctx),
    { signal },
  )
  target.addEventListener(
    'gesturechange',
    (e) => {
      stopEvent(e)
      const { gesture } = ctx.shared
      if (!gesture) return
      ctx.cancelAnimation()
      const scaleDelta = (e as SafariGestureEvent).scale / gesture.startScale
      zoomTo(
        ctx,
        gesture.startTransform.scale * scaleDelta,
        gesture.centerPoint,
        gesture.startTransform,
      )
    },
    { signal },
  )
  target.addEventListener(
    'gestureend',
    (e) => {
      stopEvent(e)
      ctx.local.isInGesture = false
      ctx.local.lastTouchCenter = null
      ctx.shared.gesture = null
    },
    { signal },
  )
}

/** Whether a wheel over `inner` went on to something else: off it, or clearly up or down. */
function hasLeft(inner: Element, { target, deltaX, deltaY }: WheelEvent) {
  const isVertical = Math.abs(deltaY) > Math.max(Math.abs(deltaX) * 2, 4)
  return isVertical || !inner.contains(target as Node)
}

/** Whether the page scrolls something of its own with the event, which the canvas then leaves alone. */
function isInnerScroll(event: WheelEvent, ctx: GestureCtx) {
  const { scroll } = ctx.shared
  const now = performance.now()
  const isNew = now - scroll.lastTime > WHEEL_GESTURE_GAP
  if (isNew || (scroll.inner && hasLeft(scroll.inner, event))) {
    scroll.inner = sidewaysScroller(event, event.deltaX, event.deltaY)
  }
  scroll.lastTime = now
  return scroll.inner !== null && !event.ctrlKey && !event.metaKey
}

function applyWheel(event: WheelEvent, ctx: GestureCtx) {
  ctx.cancelAnimation()
  if (!event.ctrlKey && !event.metaKey) {
    ctx.setTransform((prev) => ({
      ...prev,
      x: prev.x - event.deltaX,
      y: prev.y - event.deltaY,
    }))
    return
  }
  const rect = ctx.canvasRect()
  if (!rect) return
  const { wheel } = ctx.shared
  const now = performance.now()
  const dt = now - wheel.lastTime
  wheel.lastTime = now
  const isPinch =
    event.ctrlKey && !wheel.ctrlHeld && !Number.isInteger(event.deltaY)
  const point = ctx.translate(event.clientX, event.clientY)
  zoomTo(
    ctx,
    computeWheelScale(event.deltaY, dt, ctx.getTransform().scale, isPinch),
    { x: point.x - rect.left, y: point.y - rect.top },
  )
}

function startTouch(event: TouchEvent, ctx: GestureCtx) {
  if (ctx.local.isInGesture) return
  if (event.touches.length === 2) {
    event.preventDefault()
    ctx.cancelAnimation()
    ctx.shared.touchPan = null
    const { distance, center } = twoFingerGeometry(ctx, event.touches)
    ctx.shared.pinch = { lastDistance: distance, lastCenter: center }
  } else if (ctx.singleTouchPan && event.touches.length === 1) {
    const point = firstTouch(ctx, event.touches)
    ctx.shared.touchPan = { lastX: point.x, lastY: point.y, hasMoved: false }
  }
}

function pinchMove(
  event: TouchEvent,
  ctx: GestureCtx,
  pinch: NonNullable<SharedGestureState['pinch']>,
) {
  event.preventDefault()
  ctx.cancelAnimation()
  const rect = ctx.canvasRect()
  if (!rect) return
  const { distance, center } = twoFingerGeometry(ctx, event.touches)
  ctx.setTransform(
    computePinchTransform(
      ctx.getTransform(),
      distance,
      pinch.lastDistance,
      { x: center.x - rect.left, y: center.y - rect.top },
      { x: center.x - pinch.lastCenter.x, y: center.y - pinch.lastCenter.y },
      ctx.zoomLimits.minZoom,
      ctx.zoomLimits.maxZoom,
    ),
  )
  pinch.lastDistance = distance
  pinch.lastCenter = center
}

function panMove(
  event: TouchEvent,
  ctx: GestureCtx,
  pan: NonNullable<SharedGestureState['touchPan']>,
) {
  const point = firstTouch(ctx, event.touches)
  const dx = point.x - pan.lastX
  const dy = point.y - pan.lastY
  if (!pan.hasMoved && isOverSidewaysScroller(event)) {
    if (Math.hypot(dx, dy) < TOUCH_SLOP) return
    if (sidewaysScroller(event, -dx, -dy)) {
      ctx.shared.touchPan = null
      return
    }
  }
  pan.hasMoved = true
  event.preventDefault()
  ctx.cancelAnimation()
  ctx.setTransform((prev) => ({ ...prev, x: prev.x + dx, y: prev.y + dy }))
  pan.lastX = point.x
  pan.lastY = point.y
}

function moveTouch(event: TouchEvent, ctx: GestureCtx) {
  const { pinch, touchPan } = ctx.shared
  if (ctx.local.isInGesture) return
  if (event.touches.length === 2 && pinch) {
    pinchMove(event, ctx, pinch)
  } else if (
    ctx.singleTouchPan &&
    event.touches.length === 1 &&
    touchPan &&
    !pinch
  ) {
    panMove(event, ctx, touchPan)
  }
}

function endTouch(event: TouchEvent, ctx: GestureCtx) {
  const { shared } = ctx
  if (event.touches.length === 0) {
    shared.pinch = null
    shared.touchPan = null
  } else if (event.touches.length === 1 && !ctx.local.isInGesture) {
    shared.pinch = null
    if (ctx.singleTouchPan) {
      const point = firstTouch(ctx, event.touches)
      shared.touchPan = { lastX: point.x, lastY: point.y, hasMoved: true }
    }
  }
}

/** Wires wheel, touch and Safari gesture handling for one target; aborting `ctx.signal` detaches it. */
export function attachGestures(
  target: Document | HTMLElement,
  ctx: GestureCtx,
) {
  const { signal } = ctx
  const active = { signal, passive: false }
  attachCtrlTracking(target, ctx)
  attachSafariGestures(target, ctx)
  target.addEventListener(
    'wheel',
    (e) => {
      const event = e as WheelEvent
      if (ctx.local.isInGesture || isInnerScroll(event, ctx)) return
      stopEvent(event)
      applyWheel(event, ctx)
    },
    active,
  )
  target.addEventListener(
    'touchstart',
    (e) => startTouch(e as TouchEvent, ctx),
    active,
  )
  target.addEventListener(
    'touchmove',
    (e) => moveTouch(e as TouchEvent, ctx),
    active,
  )
  target.addEventListener('touchend', (e) => endTouch(e as TouchEvent, ctx), {
    signal,
  })
  target.addEventListener(
    'touchcancel',
    () => {
      ctx.shared.pinch = null
      ctx.shared.touchPan = null
    },
    { signal },
  )
}
