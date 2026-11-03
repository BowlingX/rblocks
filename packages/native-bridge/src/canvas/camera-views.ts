import {
  type CameraFrame,
  centeredTransform,
  fitWidthTransform,
  nearestPan,
  type ScreenRect,
  type Transform,
} from '@rblocks/core/ui/canvas'

import type { Rect } from '#protocol'

/** The smallest zoom a fit goes down to. */
export const MIN_ZOOM = 0.1

/** The space a fit or reset leaves around the frames on screen, at every zoom. */
export const VIEW_MARGIN = 48

const UNSCALED: Transform = { x: 0, y: 0, scale: 1 }

function withMargin({ canvasRect, insets }: CameraFrame) {
  return {
    canvasRect,
    insets: {
      top: insets.top + VIEW_MARGIN,
      right: insets.right + VIEW_MARGIN,
      bottom: insets.bottom + VIEW_MARGIN,
      left: insets.left + VIEW_MARGIN,
    },
  }
}

/** `bounds` across the width of the safe area less the margin, at most 100%, with its top in view. */
export function fitView(view: CameraFrame, bounds: Rect): Transform {
  return fitWidthTransform({
    ...withMargin(view),
    target: bounds,
    base: UNSCALED,
    minZoom: MIN_ZOOM,
  })
}

/** `frame` at 100%, centered across the safe area with its top in view, the margin above it. */
export function resetView(view: CameraFrame, frame: Rect): Transform {
  return centeredTransform({
    ...withMargin(view),
    content: frame,
    base: { ...UNSCALED, y: -frame.y },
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
