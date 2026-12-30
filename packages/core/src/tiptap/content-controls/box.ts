export interface Point {
  readonly x: number
  readonly y: number
}

export interface Box extends Point {
  readonly width: number
  readonly height: number
}

/** 1 where lines go from left to right, -1 where they go from right to left. */
export type Forward = 1 | -1

export const rightOf = ({ x, width }: Box) => x + width
export const bottomOf = ({ y, height }: Box) => y + height
export const middleOf = ({ x, y, width, height }: Box): Point => ({
  x: x + width / 2,
  y: y + height / 2,
})

/** Around two corners, in any order. */
export function boxBetween(a: Point, b: Point): Box {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  }
}

export function boxAround({ x, y }: Point, width: number, height = width): Box {
  return { x: x - width / 2, y: y - height / 2, width, height }
}

/** Null where they do not overlap. */
export function overlap(a: Box, b: Box): Box | null {
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)]
  const width = Math.min(rightOf(a), rightOf(b)) - x
  const height = Math.min(bottomOf(a), bottomOf(b)) - y
  return width > 0 && height > 0 ? { x, y, width, height } : null
}

export function contains(box: Box, { x, y }: Point) {
  return x >= box.x && x < rightOf(box) && y >= box.y && y < bottomOf(box)
}

export const startOf = (box: Box, forward: Forward) =>
  forward > 0 ? box.x : rightOf(box)

export const endOf = (box: Box, forward: Forward) =>
  forward > 0 ? rightOf(box) : box.x

/** The left edge of what is `width` wide and starts at `start`. */
export const leftFrom = (start: number, width: number, forward: Forward) =>
  forward > 0 ? start : start - width

/** Reaches out by `before` ahead of the box's start and `after` its end. */
export function reachingOut(
  box: Box,
  forward: Forward,
  before: number,
  after = 0,
): Box {
  const left = forward > 0 ? before : after
  return { ...box, x: box.x - left, width: box.width + before + after }
}

interface Span {
  readonly from: number
  readonly to: number
}

/** `at`, moved into `room` on the sides `beside` lies in it. */
function keptAlong(at: number, size: number, beside: Span, room: Span) {
  let kept = at
  if (beside.to <= room.to) kept = Math.min(kept, room.to - 1 - size)
  if (beside.from >= room.from) kept = Math.max(kept, room.from + 1)
  return kept
}

/** Keeps a control in `bounds`; one beside a part of the table out of them stays with it. */
export function keptIn(box: Box, bounds: Box | null, beside: Box): Box {
  if (!bounds) return box
  return {
    ...box,
    x: keptAlong(
      box.x,
      box.width,
      { from: beside.x, to: rightOf(beside) },
      { from: bounds.x, to: rightOf(bounds) },
    ),
    y: keptAlong(
      box.y,
      box.height,
      { from: beside.y, to: bottomOf(beside) },
      { from: bounds.y, to: bottomOf(bounds) },
    ),
  }
}
