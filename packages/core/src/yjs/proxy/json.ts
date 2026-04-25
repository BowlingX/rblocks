import * as Y from 'yjs'

import { getFragmentId } from './fragment-registry.js'
import {
  PLACEHOLDER_REF_KEY_NAME,
  type RichTextPlaceholder,
  isRichText,
} from './richtext.js'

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
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      result[key] = serializeWithFragments(val)
    }
    return result
  }
  return value
}
