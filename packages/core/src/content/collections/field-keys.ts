import { isPlainObject } from 'es-toolkit'

import type { ItemReferenceValue } from '#fields/reference/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import { isItemReference } from '#fields/reference/helpers.js'
import { referenceFieldTarget } from '#fields/reference/targets.js'

export interface ReferenceHop {
  /** The reference key, dot-separated for nested fields. */
  key: string
  segments: string[]
  target: CollectionSchema
}

export type ExpandedReference = ItemReferenceValue & {
  item?: { id: string; data: object } | null
}

/** The reference key `path` starts with in `collection` and the rest of the path; null when it starts with none. */
export function splitReferencePath(collection: CollectionSchema, path: string) {
  const segments = path.split('.')
  for (const end of segments.keys()) {
    const key = segments.slice(0, end + 1).join('.')
    const target = referenceFieldTarget(collection, key)
    if (target) {
      const hop: ReferenceHop = {
        key,
        segments: segments.slice(0, end + 1),
        target,
      }
      return { hop, rest: segments.slice(end + 1).join('.') }
    }
  }
  return null
}

/** The item references at `segments` inside `value`, through objects, lists and union branches. */
export function referencesAt(
  value: unknown,
  segments: readonly string[],
): ExpandedReference[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => referencesAt(entry, segments))
  }
  if (segments.length === 0) return isItemReference(value) ? [value] : []
  const [head = '', ...rest] = segments
  return isPlainObject(value) ? referencesAt(value[head], rest) : []
}

/** `value` with every item reference at `segments` replaced by `map` of it. */
export function mapReferencesAt(
  value: unknown,
  segments: readonly string[],
  map: (reference: ExpandedReference) => unknown,
): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => mapReferencesAt(entry, segments, map))
  }
  if (segments.length === 0) return isItemReference(value) ? map(value) : value
  const [head = '', ...rest] = segments
  return isPlainObject(value) && head in value
    ? { ...value, [head]: mapReferencesAt(value[head], rest, map) }
    : value
}
