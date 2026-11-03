import type { EditorFrame } from '@rblocks/core/viewport'

import type { Point, Rect } from '#protocol'

/** The space between frames side by side, in world pixels. */
export const FRAME_GAP = 120

/** Where each frame starts: side by side in render order with their tops aligned. */
export function initialOrigins(
  frames: readonly Pick<EditorFrame, 'id' | 'width'>[],
  gap = FRAME_GAP,
) {
  const origins: Record<string, Point> = {}
  let x = 0
  for (const frame of frames) {
    origins[frame.id] = { x, y: 0 }
    x += frame.width + gap
  }
  return origins
}

/** The smallest rect around every rect; null without rects. */
export function boundsOf(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null
  const left = Math.min(...rects.map((rect) => rect.x))
  const top = Math.min(...rects.map((rect) => rect.y))
  const right = Math.max(...rects.map((rect) => rect.x + rect.width))
  const bottom = Math.max(...rects.map((rect) => rect.y + rect.height))
  return { x: left, y: top, width: right - left, height: bottom - top }
}
