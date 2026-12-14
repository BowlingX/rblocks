import type { FrameLayout, Point, Rect } from '#protocol'

/** The space between the frames of the web editor's canvas, in its content pixels. */
export const WEB_FRAME_GAP = 32

type PlacedFrame = Pick<FrameLayout, 'frameId' | 'rect'>

/**
 * The frames as the web editor's canvas places them: side by side in render
 * order with their tops at its origin. Each reaches down without end, so a
 * point below a frame stays with it.
 */
export function webFrames(frames: readonly PlacedFrame[]): PlacedFrame[] {
  let x = 0
  return frames.map(({ frameId, rect }) => {
    const placed = {
      frameId,
      rect: { x, y: 0, width: rect.width, height: Number.POSITIVE_INFINITY },
    }
    x += rect.width + WEB_FRAME_GAP
    return placed
  })
}

function distance({ x, y }: Point, rect: Rect) {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.width))
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.height))
  return Math.hypot(dx, dy)
}

function nearestFrame(point: Point, frames: readonly PlacedFrame[]) {
  let nearest: PlacedFrame | undefined
  let least = Number.POSITIVE_INFINITY
  for (const frame of frames) {
    const away = distance(point, frame.rect)
    if (away < least) {
      nearest = frame
      least = away
    }
  }
  return nearest
}

/**
 * `point` among the frames `from` where it is among the same frames as `to`
 * places them: at the same place in the frame it is over, else in the nearest
 * one. Null while neither side places that frame.
 */
export function carriedPoint(
  point: Point,
  from: readonly PlacedFrame[],
  to: readonly PlacedFrame[],
): Point | null {
  const frame = nearestFrame(point, from)
  const target = frame && to.find(({ frameId }) => frameId === frame.frameId)
  if (!frame || !target) return null
  return {
    x: point.x - frame.rect.x + target.rect.x,
    y: point.y - frame.rect.y + target.rect.y,
  }
}
