import type { LineRange } from './table-target.js'

type Lines = Pick<LineRange, 'from' | 'to'>

export const MAX_TABLE_LINES = 50

/** Shrinking takes only the `empty` lines at the end. */
export function allowedCount(current: number, empty: number, wanted: number) {
  const least = Math.max(current - empty, 1)
  return Math.min(Math.max(wanted, least), Math.max(MAX_TABLE_LINES, current))
}

/** False where the lines' own edges cut a merged cell, which reaches across the `joined` boundaries. */
export function canCopy(joined: readonly number[], { from, to }: Lines) {
  return !joined.includes(from) && !joined.includes(to + 1)
}

/** False where the lines would stay, leave the table's `count` or cut a merged cell. */
export function canMove(
  joined: readonly number[],
  count: number,
  lines: Lines,
  target: number,
) {
  const { from, to } = lines
  return (
    target >= 0 &&
    target <= count &&
    (target < from || target > to + 1) &&
    canCopy(joined, lines) &&
    !joined.includes(target)
  )
}
