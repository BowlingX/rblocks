import * as Y from 'yjs'

import { ITEM_ID_KEY } from './types.js'

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !(value instanceof Y.AbstractType)
  )
}

export function itemIdOf(item: unknown) {
  return isPlainObject(item) && typeof item[ITEM_ID_KEY] === 'string'
    ? item[ITEM_ID_KEY]
    : undefined
}
