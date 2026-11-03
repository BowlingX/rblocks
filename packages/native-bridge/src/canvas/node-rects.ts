import type { ScreenRect } from '@rblocks/core/ui/canvas'

import { getSelectionInfo } from '@rblocks/core/internal/editor/selection.js'

import type { Rect } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

export interface FrameRect {
  frameId: string
  rect: Rect
}

function rounded(value: number) {
  return Math.round(value * 100) / 100
}

/** The rects of `nodeId` in every frame that renders it, in web view coordinates. */
export function nodeFrameRects(
  { frames, surface }: Pick<CanvasValue, 'frames' | 'surface'>,
  nodeId: string,
): FrameRect[] {
  return frames.flatMap(({ id }) => {
    const info = getSelectionInfo(surface, id, nodeId)
    if (!info) return []
    const { left, top, width, height } = info.rect
    return [
      {
        frameId: id,
        rect: {
          x: rounded(left),
          y: rounded(top),
          width: rounded(width),
          height: rounded(height),
        },
      },
    ]
  })
}

/** {@link nodeFrameRects} as client rects. */
export function nodeScreenRects(
  canvas: Pick<CanvasValue, 'frames' | 'surface'>,
  nodeId: string,
): ScreenRect[] {
  return nodeFrameRects(canvas, nodeId).map(({ rect }) => ({
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
  }))
}
