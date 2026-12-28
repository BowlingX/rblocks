import type { EditorFrame, FrameSize } from '@rblocks/core/viewport'

import type { FrameLayout, Point, Rect } from '#protocol'

/** The space between frames side by side, in world pixels. */
export const FRAME_GAP = 120

type Origins = Readonly<Record<string, Point>>

type PlacedFrame = FrameSize & Point

/** `placed` with every frame that starts at `from` or right of it moved by `by`. */
function shifted(placed: readonly PlacedFrame[], from: number, by: number) {
  return placed.map(({ id, width, x, y }) => ({
    id,
    width,
    x: x >= from ? x + by : x,
    y,
  }))
}

function withoutFrame(placed: readonly PlacedFrame[], frame: PlacedFrame) {
  return shifted(
    placed.filter(({ id }) => id !== frame.id),
    frame.x + frame.width,
    -(frame.width + FRAME_GAP),
  )
}

function withWidth(
  placed: readonly PlacedFrame[],
  frame: PlacedFrame,
  width: number,
) {
  const others = placed.filter(({ id }) => id !== frame.id)
  const by = width - frame.width
  return [...shifted(others, frame.x + frame.width, by), { ...frame, width }]
}

/** Where a new frame goes and from where the others make room: right of the frame before it, else where the frame after it was. */
function placeFor(previous?: PlacedFrame, next?: PlacedFrame) {
  if (!previous) return { x: next?.x ?? 0, y: next?.y ?? 0, from: next?.x ?? 0 }
  const edge = previous.x + previous.width
  return { x: edge + FRAME_GAP, y: previous.y, from: edge }
}

/**
 * Where the frames start once `before` became `after`. A frame keeps its
 * place; a new one goes right of the frame before it, and the frames right of
 * one that came, went or changed its width keep their distance to it.
 */
export function arrangedOrigins(
  origins: Origins,
  before: readonly FrameSize[],
  after: readonly FrameSize[],
): Origins {
  let placed: readonly PlacedFrame[] = before.map(({ id, width }) => {
    const { x, y } = origins[id]!
    return { id, width, x, y }
  })
  const placedFrame = (id: string | undefined) =>
    placed.find((frame) => frame.id === id)
  for (const { id } of before) {
    const gone = !after.some((frame) => frame.id === id) && placedFrame(id)
    if (gone) placed = withoutFrame(placed, gone)
  }
  for (const { id, width } of after) {
    const kept = placedFrame(id)
    if (kept) placed = withWidth(placed, kept, width)
  }
  for (const [index, { id, width }] of after.entries()) {
    if (placedFrame(id)) continue
    const next = after.slice(index + 1).find((frame) => placedFrame(frame.id))
    const { x, y, from } = placeFor(
      placedFrame(after[index - 1]?.id),
      placedFrame(next?.id),
    )
    placed = [...shifted(placed, from, width + FRAME_GAP), { id, width, x, y }]
  }
  return Object.fromEntries(placed.map(({ id, x, y }) => [id, { x, y }]))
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
