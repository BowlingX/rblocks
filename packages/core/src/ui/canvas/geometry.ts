export interface Transform {
  x: number
  y: number
  scale: number
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

/** The camera between `from` and `to`, zooming around the point both share. */
export function mixTransforms(
  from: Transform,
  to: Transform,
  t: number,
): Transform {
  const ratio = to.scale / from.scale
  const pan = Math.abs(ratio - 1) < 1e-6 ? t : (ratio ** t - 1) / (ratio - 1)
  return {
    x: from.x + (to.x - from.x) * pan,
    y: from.y + (to.y - from.y) * pan,
    scale: from.scale * ratio ** t,
  }
}

export function getTouchCenter(touches: TouchList) {
  const [t1, t2] = Array.from(touches) as [Touch, Touch]

  const distance = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
  const centerX = (t1.clientX + t2.clientX) / 2
  const centerY = (t1.clientY + t2.clientY) / 2

  return { distance, centerX, centerY }
}

export function getRenderedScale(el: HTMLElement | null, rect?: DOMRect) {
  if (!el || el.offsetWidth === 0) return 1
  return (rect ?? el.getBoundingClientRect()).width / el.offsetWidth
}

export function zoomAtPoint(
  base: Transform,
  targetScale: number,
  pointX: number,
  pointY: number,
) {
  const scaleRatio = targetScale / base.scale
  return {
    x: pointX - scaleRatio * (pointX - base.x),
    y: pointY - scaleRatio * (pointY - base.y),
    scale: targetScale,
  }
}

const ZOOM_SPEED_PINCH = 0.01
const ZOOM_SPEED_MOUSE_WHEEL = 0.0015
const MAX_MOUSE_WHEEL_ZOOM_PER_MS = 0.009

// Chrome sends trackpad pinches as ctrl+wheel with deltaY = 100 * ln(scale),
// so the pinch speed inverts it exactly.
// Smooth-scrolling mice emit hundreds of pixels per frame;
// capping by elapsed time keeps them steady at any frame rate.
export function computeWheelScale(
  deltaY: number,
  dt: number,
  currentScale: number,
  isPinch: boolean,
) {
  if (isPinch) return currentScale * Math.exp(-deltaY * ZOOM_SPEED_PINCH)
  const step = Math.min(
    Math.abs(clamp(deltaY, -300, 300)) * ZOOM_SPEED_MOUSE_WHEEL,
    dt * MAX_MOUSE_WHEEL_ZOOM_PER_MS,
  )
  return currentScale * Math.exp(-Math.sign(deltaY) * step)
}

export function computePinchTransform(
  current: Transform,
  distance: number,
  lastDistance: number,
  focalPoint: { x: number; y: number },
  pan: { x: number; y: number },
  minZoom: number,
  maxZoom: number,
) {
  const scaleRatio = distance / lastDistance
  const newScale = clamp(current.scale * scaleRatio, minZoom, maxZoom)
  const actualScaleRatio = newScale / current.scale

  return {
    x: focalPoint.x - actualScaleRatio * (focalPoint.x - current.x) + pan.x,
    y: focalPoint.y - actualScaleRatio * (focalPoint.y - current.y) + pan.y,
    scale: newScale,
  }
}

export interface Insets {
  top?: number
  right?: number
  bottom?: number
  left?: number
}

export type ViewportPadding = Insets | (() => Insets)

export function resolveInsets(viewportPadding: ViewportPadding | undefined) {
  const i =
    typeof viewportPadding === 'function'
      ? viewportPadding()
      : (viewportPadding ?? {})
  return {
    top: i.top ?? 0,
    right: i.right ?? 0,
    bottom: i.bottom ?? 0,
    left: i.left ?? 0,
  }
}

export function clampOffset(centeredOffset: number, inset: number) {
  return inset > 0 ? Math.max(0, centeredOffset) : centeredOffset
}

/**
 * How far a span must move to lie within `[min, max]`, like
 * `scrollIntoView({ block: 'nearest' })`: zero when it already fits,
 * aligned to its start when it is larger than the range.
 */
export function nearestDelta(
  start: number,
  size: number,
  min: number,
  max: number,
) {
  if (start < min || size > max - min) return min - start
  return Math.min(0, max - (start + size))
}

/** A client rect of the canvas element, such as its `DOMRect`. */
export type CanvasRect = Pick<
  DOMRect,
  'left' | 'top' | 'right' | 'bottom' | 'width' | 'height'
>

/** The part of the canvas inside the insets. */
export function getSafeArea(
  canvasRect: Pick<CanvasRect, 'width' | 'height'>,
  insets: ReturnType<typeof resolveInsets>,
) {
  return {
    width: canvasRect.width - insets.left - insets.right,
    height: canvasRect.height - insets.top - insets.bottom,
  }
}

/** A rect in client coordinates, such as a `DOMRect`. */
export type ScreenRect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

/** `rect` in canvas coordinates under `camera`. */
export function toCanvasBox(
  rect: ScreenRect,
  canvasRect: Pick<CanvasRect, 'left' | 'top'>,
  camera: Transform,
): CanvasBox {
  return {
    x: (rect.left - canvasRect.left - camera.x) / camera.scale,
    y: (rect.top - canvasRect.top - camera.y) / camera.scale,
    width: rect.width / camera.scale,
    height: rect.height / camera.scale,
  }
}

/** How the camera is placed first, and where `resetView` returns to. */
export type InitialView = 'fit' | 'fit-width'

/** A box in canvas coordinates, before the camera transform. */
export interface CanvasBox {
  x: number
  y: number
  width: number
  height: number
}

/** Input of the fit transforms: the canvas, its insets, the box to fit and the camera to start from. */
export interface FitTransformInput {
  canvasRect: CanvasRect
  insets: ReturnType<typeof resolveInsets>
  target: CanvasBox
  base: Transform
  minZoom: number
}

/** Places `target` at the top of the safe area at `fit` clamped between `minZoom` and 1, with `content` centered horizontally. */
function topAlignedTransform(
  { canvasRect, insets, target, base, minZoom }: FitTransformInput,
  fit: number,
  content: CanvasBox,
) {
  const scale = clamp(fit, minZoom, 1)
  const { x } = centeredTransform({
    canvasRect,
    insets,
    content,
    base: { ...base, scale },
    centerX: true,
    centerY: false,
  })
  return { x, y: insets.top + base.y - target.y * scale, scale }
}

/**
 * Scales `target` to the safe area's width, between `minZoom` and 1,
 * centered horizontally with its top at the top of the safe area.
 */
export function fitWidthTransform(options: FitTransformInput) {
  const { canvasRect, insets, target } = options
  const fit = getSafeArea(canvasRect, insets).width / target.width
  return topAlignedTransform(options, fit, target)
}

/** How a revealed rect lands: the shortest pan at the current zoom, or with its top at the top of the safe area, zoomed (at most 100%) to fit entirely for `'start'` or by its width for `'width'`. */
export type RevealAlign = 'nearest' | 'start' | 'width'

/** A camera position that does not depend on the current one: all of the content, or a client rect. */
export type CanvasView =
  | 'content'
  | { rect: ScreenRect; align: Exclude<RevealAlign, 'nearest'> }

/**
 * Scales `target` to fit the safe area, between `minZoom` and 1, with its top
 * at the top of the safe area and `content` centered horizontally.
 */
export function revealStartTransform(
  options: FitTransformInput & { content: CanvasBox },
) {
  const { canvasRect, insets, target, content } = options
  const safeArea = getSafeArea(canvasRect, insets)
  const fit = Math.min(
    safeArea.width / target.width,
    safeArea.height / target.height,
  )
  return topAlignedTransform(options, fit, content)
}

/** Centers `content` in the safe area on the axes asked for, at the scale of `base` and offset by it on the others. */
export function centeredTransform({
  canvasRect,
  insets,
  content,
  base,
  centerX,
  centerY,
}: {
  canvasRect: CanvasRect
  insets: ReturnType<typeof resolveInsets>
  content: CanvasBox
  base: Transform
  centerX: boolean
  centerY: boolean
}) {
  const safeArea = getSafeArea(canvasRect, insets)
  const { scale } = base
  return {
    x: centerX
      ? insets.left +
        clampOffset((safeArea.width - content.width * scale) / 2, insets.left) -
        content.x * scale
      : insets.left + base.x,
    y: centerY
      ? insets.top +
        clampOffset(
          (safeArea.height - content.height * scale) / 2,
          insets.top,
        ) -
        content.y * scale
      : insets.top + base.y,
    scale,
  }
}

/** The canvas as the camera helpers see it: its client rect, its resolved insets and the current camera. */
export interface CameraFrame {
  canvasRect: CanvasRect
  insets: ReturnType<typeof resolveInsets>
  camera: Transform
}

/** Centers `box` in the safe area at `scale`. */
export function centerOnBox(
  { canvasRect, insets }: CameraFrame,
  box: CanvasBox,
  scale: number,
): Transform {
  const safeArea = getSafeArea(canvasRect, insets)
  return {
    x: insets.left + safeArea.width / 2 - (box.x + box.width / 2) * scale,
    y: insets.top + safeArea.height / 2 - (box.y + box.height / 2) * scale,
    scale,
  }
}

/** Centers the client rect `rect` in the safe area at `scale`. */
export function centerOnRect(
  frame: CameraFrame,
  rect: ScreenRect,
  scale: number,
) {
  const box = toCanvasBox(rect, frame.canvasRect, frame.camera)
  return centerOnBox(frame, box, scale)
}

/** Zoom bounds of a fit and the margin it keeps on each side, 50px by default. */
export interface FitBounds {
  padding?: number
  minZoom: number
  maxZoom: number
}

/** Centers `box` in the safe area, zoomed to fit inside it with `padding` on each side. */
export function fitBoxTransform(
  frame: CameraFrame,
  box: CanvasBox,
  { padding = 50, minZoom, maxZoom }: FitBounds,
) {
  const safeArea = getSafeArea(frame.canvasRect, frame.insets)
  const fit = Math.min(
    (safeArea.width - padding * 2) / box.width,
    (safeArea.height - padding * 2) / box.height,
  )
  return centerOnBox(frame, box, clamp(fit, minZoom, maxZoom))
}

/**
 * The shortest pan that brings the client rect `rect` into the safe area, like
 * `scrollIntoView({ block: 'nearest' })`; null when it is already inside.
 */
export function nearestPan(
  { canvasRect, insets, camera }: CameraFrame,
  rect: ScreenRect,
) {
  const dx = nearestDelta(
    rect.left,
    rect.width,
    canvasRect.left + insets.left,
    canvasRect.right - insets.right,
  )
  const dy = nearestDelta(
    rect.top,
    rect.height,
    canvasRect.top + insets.top,
    canvasRect.bottom - insets.bottom,
  )
  return dx === 0 && dy === 0 ? null : { x: camera.x + dx, y: camera.y + dy }
}

/** Input of `resetViewTransform`. */
export interface ResetViewInput {
  frame: CameraFrame
  initialView: InitialView | undefined
  /** The camera of the initial position and scale. */
  base: Transform
  content: CanvasBox
  /** The box `fit-width` fits; the content by default. */
  fitTarget?: CanvasBox
  minZoom: number
  maxZoom: number
  centerX: boolean
  centerY: boolean
}

/**
 * Where `resetView` lands: the content fitted for `fit`, the fit target's
 * width fitted for `fit-width`, else the base camera with the content
 * centered on the axes asked for.
 */
export function resetViewTransform({
  frame,
  initialView,
  base,
  content,
  fitTarget = content,
  minZoom,
  maxZoom,
  centerX,
  centerY,
}: ResetViewInput) {
  const { canvasRect, insets } = frame
  if (initialView === 'fit') {
    return fitBoxTransform(frame, content, { minZoom, maxZoom })
  }
  if (initialView === 'fit-width') {
    return fitWidthTransform({
      canvasRect,
      insets,
      target: fitTarget,
      base,
      minZoom,
    })
  }
  return centeredTransform({
    canvasRect,
    insets,
    content,
    base,
    centerX,
    centerY,
  })
}
