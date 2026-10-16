import { toPath } from 'es-toolkit/compat'

import { isIndexSegment } from '#utils/index-segment.js'

const PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function isPrototypeKey(segment: string) {
  return PROTOTYPE_KEYS.has(segment)
}

function ownContainer(node: Record<string, unknown>, key: string) {
  const child = Object.hasOwn(node, key) ? node[key] : undefined
  return typeof child === 'object' && child !== null ? child : undefined
}

/** Sets `value` at `path` like es-toolkit's `set`, but descends only into own objects, so no path writes onto a prototype or an inherited method; a path through a prototype key writes nothing. */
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
    if (!ownContainer(node, segment)) {
      node[segment] = isIndexSegment(segments[index + 1] ?? last) ? [] : {}
    }
    node = node[segment] as Record<string, unknown>
  }
  node[last] = value
  return target
}
