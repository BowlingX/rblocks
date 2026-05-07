import * as Y from 'yjs'

import { getFragmentId } from './fragment-registry.js'
import {
  PLACEHOLDER_REF_KEY_NAME,
  type RichTextPlaceholder,
  isRichText,
} from './richtext.js'
import { ITEM_ID_KEY } from './types.js'

export function yMapToJSON(ymap: Y.Map<unknown>) {
  const result: Record<string, unknown> = {}
  for (const [key, value] of ymap.entries()) {
    result[key] = yValueToJSON(value)
  }
  return result
}

export function yArrayToJSON(yarray: Y.Array<unknown>): unknown[] {
  return yarray.toArray().map((v) => yValueToJSON(v))
}

export function yValueToJSON(value: unknown) {
  if (value instanceof Y.XmlFragment) {
    const id = getFragmentId(value)
    return {
      type: 'doc',
      [PLACEHOLDER_REF_KEY_NAME]: id,
    } satisfies RichTextPlaceholder
  }
  if (value instanceof Y.Map) {
    return yMapToJSON(value)
  }
  if (value instanceof Y.Array) {
    return yArrayToJSON(value)
  }
  return value
}

export function serializeWithFragments(value: unknown): unknown {
  if (isRichText(value)) {
    return value.toJSONContent()
  }
  if (Array.isArray(value)) {
    return value.map((v) => serializeWithFragments(v))
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {}
    // Y.Map proxies expose the synthetic `__id` outside of `Object.keys` —
    // peek at it explicitly so static / preview rendering carries the
    // stable id into the serialized document.
    const id = (value as Record<string, unknown>)[ITEM_ID_KEY]
    if (typeof id === 'string') {
      result[ITEM_ID_KEY] = id
    }
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      result[key] = serializeWithFragments(val)
    }
    return result
  }
  return value
}
