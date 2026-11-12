import type { EditorFrame } from '@rblocks/core/viewport'

import type { FrameLayout, Point, Rect } from '#protocol'

/** The space between frames side by side, in world pixels. */
export const FRAME_GAP = 120

/** Where each frame starts: side by side in render order with their tops aligned. */
export function initialOrigins(
  frames: readonly Pick<EditorFrame, 'id' | 'width'>[],
) {
  const origins: Record<string, Point> = {}
  let x = 0
  for (const frame of frames) {
    origins[frame.id] = { x, y: 0 }
    x += frame.width + FRAME_GAP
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

/** The rects with an area in the primary frame, else those in any frame, else every rect: a node shows in the primary frame wherever it shows there. */
export function inPrimaryFrame<T extends { frameId: string; rect: Rect }>(
  frames: readonly Pick<EditorFrame, 'id' | 'role'>[],
  rects: readonly T[],
): readonly T[] {
  const primary = frames.find((frame) => frame.role === 'primary')?.id
  const shown = rects.filter(({ rect }) => rect.width > 0 && rect.height > 0)
  const inPrimary = shown.filter((rect) => rect.frameId === primary)
  if (inPrimary.length > 0) return inPrimary
  return shown.length > 0 ? shown : rects
}

/** The rect of the primary frame; undefined without one. */
export function primaryRect(
  frames: readonly Pick<FrameLayout, 'role' | 'rect'>[],
): Rect | undefined {
  return frames.find((frame) => frame.role === 'primary')?.rect
}
