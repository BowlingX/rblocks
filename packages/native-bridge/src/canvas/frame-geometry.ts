import type { CameraFrame } from '@rblocks/core/ui/canvas'

import type { FrameLayout, Insets } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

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

/** The canvas as the camera helpers see it, inside native's insets. */
export function cameraFrame(
  { rootRef, store }: CanvasValue,
  insets: Insets,
): CameraFrame {
  return {
    canvasRect: rootRef.current!.getBoundingClientRect(),
    insets,
    camera: store.getState().transform,
  }
}
