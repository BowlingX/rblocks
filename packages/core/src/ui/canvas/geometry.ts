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

// Note: As the scroll momentum is different between trackpad and mouse wheel, we use different zoom speeds for each.
// This works at least well on a MacBook Trackpad...We might want to tune this in the future for different devices.
const ZOOM_SPEED_TRACKPAD = 0.01
const ZOOM_SPEED_MOUSE_WHEEL = 0.0015

// FIXME: On chrome the `isTrackpad` detection does not work well in save-energy mode (it thinks we are using a mouse wheel);
// However this is the best compromise that I found so far; Revisit in the future
export function computeWheelScale(
  deltaY: number,
  dt: number,
  currentScale: number,
) {
  const clamped = clamp(deltaY, -300, 300)
  const isTrackpad = Math.abs(clamped) < 25 && dt > 0 && dt < 20
  const zoomSpeed = isTrackpad ? ZOOM_SPEED_TRACKPAD : ZOOM_SPEED_MOUSE_WHEEL
  return currentScale * Math.exp(-clamped * zoomSpeed)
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
