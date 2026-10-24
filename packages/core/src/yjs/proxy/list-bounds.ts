import { clamp } from 'es-toolkit'
import { toInteger } from 'es-toolkit/compat'

/** Resolves a possibly negative index relative to `length`, clamped to `[0, length]` like `Array.prototype` methods do. */
export function relativeIndex(value: unknown, length: number) {
  const relative = toInteger(value)
  return relative < 0
    ? Math.max(length + relative, 0)
    : Math.min(relative, length)
}

export function isIndexWithin(index: number, length: number) {
  return Number.isInteger(index) && index >= 0 && index < length
}

function deleteCount(length: number, start: number, args: readonly unknown[]) {
  if (args.length === 0) return 0
  if (args.length === 1) return length - start
  return clamp(toInteger(args[1]), 0, length - start)
}

/** The deletion range `Array.prototype.splice` would use for `args` on a list of `length`. */
export function spliceRange(length: number, args: readonly unknown[]) {
  const start = relativeIndex(args[0], length)
  return { start, count: deleteCount(length, start, args) }
}

/** The `[start, end)` range `Array.prototype.fill` and `copyWithin` would use on a list of `length`. */
export function indexRange(length: number, start: unknown, end: unknown) {
  return {
    start: relativeIndex(start, length),
    end: end === undefined ? length : relativeIndex(end, length),
  }
}
