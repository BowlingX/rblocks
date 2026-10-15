// oxlint-disable-next-line no-restricted-imports -- the guarded wrapper itself
import { set, toPath } from 'es-toolkit/compat'

const PROTOTYPE_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function isPrototypeKey(segment: string) {
  return PROTOTYPE_KEYS.has(segment)
}

/** es-toolkit's `set` skips only `__proto__`; a path through `constructor.prototype` would write to `Object.prototype`, so such a path writes nothing. */
export function setPath<T extends object>(
  target: T,
  path: string | readonly string[],
  value: unknown,
) {
  const segments = typeof path === 'string' ? toPath(path) : [...path]
  if (segments.some((segment) => isPrototypeKey(segment))) return target
  return set(target, segments, value)
}
