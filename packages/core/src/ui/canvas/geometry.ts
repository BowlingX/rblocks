export interface Transform {
  x: number
  y: number
  scale: number
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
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

export function getSafeArea(
  canvasRect: DOMRect,
  insets: ReturnType<typeof resolveInsets>,
) {
  return {
    width: canvasRect.width - insets.left - insets.right,
    height: canvasRect.height - insets.top - insets.bottom,
  }
}

export function toCanvasBox(
  rect: DOMRect,
  canvasRect: DOMRect,
  camera: Transform,
) {
  return {
    x: (rect.left - canvasRect.left - camera.x) / camera.scale,
    y: (rect.top - canvasRect.top - camera.y) / camera.scale,
    width: rect.width / camera.scale,
    height: rect.height / camera.scale,
  }
}

export function centeredTransform({
  canvasRect,
  insets,
  content,
  base,
  centerX,
  centerY,
}: {
  canvasRect: DOMRect
  insets: ReturnType<typeof resolveInsets>
  content: { x: number; y: number; width: number; height: number }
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
