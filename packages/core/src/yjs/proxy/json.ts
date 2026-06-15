import * as Y from 'yjs'

import { isListContainer, listItems, listKeys } from './list.js'
import {
  RICH_TEXT_PLACEHOLDER_KEY,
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

export function listContainerToJSON(container: Y.Map<unknown>): unknown[] {
  const items = listItems(container)
  return listKeys(container).map((key) => {
    const value = items.get(key)
    const json = yValueToJSON(value)
    if (json !== null && typeof json === 'object' && !Array.isArray(json)) {
      ;(json as Record<string, unknown>)[ITEM_ID_KEY] = key
    }
    return json
  })
}

export function yValueToJSON(value: unknown): unknown {
  if (value instanceof Y.XmlFragment) {
    return {
      type: 'doc',
      [RICH_TEXT_PLACEHOLDER_KEY]: true,
    } satisfies RichTextPlaceholder
  }
  if (isListContainer(value)) {
    return listContainerToJSON(value)
  }
  if (value instanceof Y.Map) {
    return yMapToJSON(value)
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
