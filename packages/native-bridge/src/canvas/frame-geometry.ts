import type { CameraFrame } from '@rblocks/core/ui/canvas'

import type { FrameLayout, Insets } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

import { transformOf } from './camera.js'
import { iframeOf } from './node-rects.js'
import { viewRect } from './page-scale.js'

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
      },
    ]
  })
}

/** The canvas as the camera helpers see it in web view coordinates, inside native's insets; the transforms they return are cameras with `cameraOf`. */
export function cameraFrame(
  { rootRef, store }: CanvasValue,
  insets: Insets,
): CameraFrame {
  const { camera, pageScale } = store.getState()
  const root = rootRef.current!.getBoundingClientRect()
  return {
    canvasRect: DOMRect.fromRect(viewRect(root, pageScale)),
    insets,
    camera: transformOf(camera, 1),
  }
}
