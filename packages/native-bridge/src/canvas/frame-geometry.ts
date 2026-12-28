import type { CameraFrame } from '@rblocks/core/ui/canvas'

import type { Camera, FrameLayout, Insets, Size } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

import { transformOf } from './camera.js'
import { iframeOf } from './node-rects.js'

const UNMOVED: Camera = { x: 0, y: 0, scale: 1 }

/** Every placed frame and its rect in world coordinates: at its origin and as large as the viewport its document renders in, without the frame's border. */
export function frameLayouts(canvas: CanvasValue): FrameLayout[] {
  const { origins } = canvas.store.getState()
  return canvas.frames.flatMap((frame) => {
    const iframe = iframeOf(canvas, frame.id)
    const origin = origins[frame.id]
    if (!iframe || !origin) return []
    return [
      {
        frameId: frame.id,
        role: frame.role,
        viewport: frame.viewport,
        rect: {
          ...origin,
          width: iframe.clientWidth,
          height: iframe.clientHeight,
        },
        ready: iframe.closest('[data-ready]') !== null,
      },
    ]
  })
}

/** A web view of `view`'s size under `camera` as the camera helpers see it, inside native's insets; the transforms they return are cameras with `cameraOf`. */
export function cameraFrame(
  view: Size,
  insets: Insets,
  camera: Camera = UNMOVED,
): CameraFrame {
  return {
    canvasRect: DOMRect.fromRect({ x: 0, y: 0, ...view }),
    insets,
    camera: transformOf(camera),
  }
}
