import * as Y from 'yjs'

import { isListContainer, listItems, listKeys } from './list.js'
import {
  RICH_TEXT_PLACEHOLDER_KEY,
  type RichTextPlaceholder,
  isRichText,
} from './richtext.js'
import { ITEM_ID_KEY } from './types.js'

type FragmentMapper = (fragment: Y.XmlFragment) => unknown

function richTextPlaceholder(): RichTextPlaceholder {
  return { type: 'doc', [RICH_TEXT_PLACEHOLDER_KEY]: true }
}

export function yMapToJSON(ymap: Y.Map<unknown>, fragment?: FragmentMapper) {
  const result: Record<string, unknown> = {}
  for (const [key, value] of ymap.entries()) {
    result[key] = yValueToJSON(value, fragment)
  }
  return result
}

export function listContainerToJSON(
  container: Y.Map<unknown>,
  fragment?: FragmentMapper,
): unknown[] {
  const items = listItems(container)
  return listKeys(container).map((key) => {
    const value = items.get(key)
    const json = yValueToJSON(value, fragment)
    if (json !== null && typeof json === 'object' && !Array.isArray(json)) {
      ;(json as Record<string, unknown>)[ITEM_ID_KEY] = key
    }
    return json
  })
}

export function yValueToJSON(
  value: unknown,
  fragment: FragmentMapper = richTextPlaceholder,
): unknown {
  if (value instanceof Y.XmlFragment) {
    return fragment(value)
  }
  if (isListContainer(value)) {
    return listContainerToJSON(value, fragment)
  }
  if (value instanceof Y.Map) {
    return yMapToJSON(value, fragment)
  }
  if (value instanceof Y.Array) {
    return value.toArray().map((item) => yValueToJSON(item, fragment))
  }
  if (value instanceof Y.AbstractType) {
    return value.toJSON()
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
