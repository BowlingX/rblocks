import type { CameraFrame, CanvasRect } from '@rblocks/core/ui/canvas'

import type { FrameLayout, Insets } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

import { cameraOf, transformOf } from './camera.js'
import { iframeOf } from './node-rects.js'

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

function rectInView(rect: CanvasRect, pageScale: number): CanvasRect {
  return {
    left: rect.left * pageScale,
    top: rect.top * pageScale,
    right: rect.right * pageScale,
    bottom: rect.bottom * pageScale,
    width: rect.width * pageScale,
    height: rect.height * pageScale,
  }
}

/** The canvas as the camera helpers see it in web view coordinates, inside native's insets; the transforms they return are cameras with `cameraOf(transform, 1)`. */
export function cameraFrame(
  { rootRef, store }: CanvasValue,
  insets: Insets,
): CameraFrame {
  const { transform, pageScale } = store.getState()
  return {
    canvasRect: rectInView(rootRef.current!.getBoundingClientRect(), pageScale),
    insets,
    camera: transformOf(cameraOf(transform, pageScale), 1),
  }
}
