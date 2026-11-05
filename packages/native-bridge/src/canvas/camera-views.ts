import { FRAME_LABEL_SPACE } from '@rblocks/core/internal/editor/overlays/frame-label.js'
import {
  type CameraFrame,
  centeredTransform,
  fitWidthTransform,
  nearestPan,
  type ScreenRect,
  type Transform,
} from '@rblocks/core/ui/canvas'

import type { FrameLayout, Rect } from '#protocol'

import { boundsOf, primaryRect } from './frame-layout.js'

/** The smallest zoom a fit goes down to. */
export const MIN_ZOOM = 0.1

/** The space a reset leaves around the primary frame on screen. */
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

/** What a fit spans, as the web editor's Reset View picks it: the primary frame, else every frame; null without frames. */
export function fitTarget(
  frames: readonly Pick<FrameLayout, 'role' | 'rect'>[],
): Rect | null {
  return primaryRect(frames) ?? boundsOf(frames.map((frame) => frame.rect))
}

/** The web editor's Reset View: `target` across the width of the safe area, between the smallest zoom and 100%, its top below the room the frame labels take. */
export function fitView(
  { canvasRect, insets }: CameraFrame,
  target: Rect,
): Transform {
  return fitWidthTransform({
    canvasRect,
    insets: { ...insets, top: insets.top + FRAME_LABEL_SPACE },
    target,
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
