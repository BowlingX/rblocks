import type { CameraFrame } from '@rblocks/core/ui/canvas'

import type { FrameLayout, Insets } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

/** Every placed frame and its rect in world coordinates. */
export function frameLayouts({
  frames,
  store,
  placements,
}: CanvasValue): FrameLayout[] {
  const { origins } = store.getState()
  return frames.flatMap((frame) => {
    const element = placements.get(frame.id)
    const origin = origins[frame.id]
    if (!element || !origin) return []
    return [
      {
        frameId: frame.id,
        role: frame.role,
        viewport: frame.viewport,
        rect: {
          ...origin,
          width: element.offsetWidth,
          height: element.offsetHeight,
        },
      },
    ]
  })
}

function viewportRect() {
  return new DOMRect(0, 0, window.innerWidth, window.innerHeight)
}

/** The canvas as the camera helpers see it, inside native's insets. */
export function cameraFrame(
  { rootRef, store }: CanvasValue,
  insets: Insets,
): CameraFrame {
  return {
    canvasRect: rootRef.current?.getBoundingClientRect() ?? viewportRect(),
    insets,
    camera: store.getState().transform,
  }
}
