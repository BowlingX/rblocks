import {
  type CameraFrame,
  type CanvasBox,
  centeredTransform,
  fitWidthTransform,
  nearestPan,
  type ScreenRect,
  type Transform,
} from '@rblocks/core/ui/canvas'

import type { Rect } from '#protocol'

/** The smallest zoom a fit goes down to. */
export const MIN_ZOOM = 0.1

const VIEW_MARGIN = 48

const UNSCALED: Transform = { x: 0, y: 0, scale: 1 }

function withMargin({ x, y, width, height }: Rect): CanvasBox {
  return {
    x: x - VIEW_MARGIN,
    y: y - VIEW_MARGIN,
    width: width + VIEW_MARGIN * 2,
    height: height + VIEW_MARGIN * 2,
  }
}

/** `bounds` across the width of the safe area, at most 100%, with its top in view. */
export function fitView(view: CameraFrame, bounds: Rect): Transform {
  return fitWidthTransform({
    canvasRect: view.canvasRect,
    insets: view.insets,
    target: withMargin(bounds),
    base: UNSCALED,
    minZoom: MIN_ZOOM,
  })
}

/** `frame` at 100%, centered across the safe area with its top in view. */
export function resetView(view: CameraFrame, frame: Rect): Transform {
  const content = withMargin(frame)
  return centeredTransform({
    canvasRect: view.canvasRect,
    insets: view.insets,
    content,
    base: { ...UNSCALED, y: -content.y },
    centerX: true,
    centerY: false,
  })
}

function panDistance(view: CameraFrame, rect: ScreenRect) {
  const pan = nearestPan(view, rect)
  if (!pan) return { transform: view.camera, distance: 0 }
  return {
    transform: { ...pan, scale: view.camera.scale },
    distance: Math.hypot(pan.x - view.camera.x, pan.y - view.camera.y),
  }
}

/** The shortest pan that brings one of `rects` into the safe area; the current camera when one is in view, null without rects. */
export function revealView(
  view: CameraFrame,
  rects: readonly ScreenRect[],
): Transform | null {
  let nearest: ReturnType<typeof panDistance> | null = null
  for (const rect of rects) {
    const pan = panDistance(view, rect)
    if (!nearest || pan.distance < nearest.distance) nearest = pan
  }
  return nearest?.transform ?? null
}
