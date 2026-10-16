import { toPath } from 'es-toolkit/compat'

import {
  isIndexSegment,
  MAX_INDEX_GAP,
  parseIndexSegment,
} from '#utils/index-segment.js'

const PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function isPrototypeKey(segment: string) {
  return PROTOTYPE_KEYS.has(segment)
}

function ownContainer(node: Record<string, unknown>, key: string) {
  const child = Object.hasOwn(node, key) ? node[key] : undefined
  return typeof child === 'object' && child !== null ? child : undefined
}

function writableIn(node: Record<string, unknown>, key: string) {
  if (!Array.isArray(node)) return true
  const index = parseIndexSegment(key)
  return index !== undefined && index <= node.length + MAX_INDEX_GAP
}

function writeLeaf(node: Record<string, unknown>, key: string, value: unknown) {
  if (Object.hasOwn(node, key) && Object.is(node[key], value)) return
  node[key] = value
}

/**
 * Sets `value` at `path`, creating missing objects and arrays and descending only into own
 * objects, so no path writes onto a prototype or an inherited method. A path through a prototype
 * key, a non-index key of an array or an index more than `MAX_INDEX_GAP` past its end writes nothing.
 */
export function setPath<T extends object>(
  target: T,
  path: string | readonly string[],
  value: unknown,
) {
  const segments = typeof path === 'string' ? toPath(path) : [...path]
  if (segments.some((segment) => isPrototypeKey(segment))) return target
  const last = segments.pop()
  if (last === undefined) return target
  let node = target as Record<string, unknown>
  for (const [index, segment] of segments.entries()) {
    if (!writableIn(node, segment)) return target
    if (!ownContainer(node, segment)) {
      node[segment] = isIndexSegment(segments[index + 1] ?? last) ? [] : {}
    }
    node = node[segment] as Record<string, unknown>
  }
  if (writableIn(node, last)) writeLeaf(node, last, value)
  return target
}
