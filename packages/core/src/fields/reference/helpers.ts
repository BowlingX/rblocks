import { isReferenceMarker } from '#cms/reference-marker.js'

import type { ItemReferenceValue } from './types.js'

export function isItemReference(value: unknown): value is ItemReferenceValue {
  return isReferenceMarker(value, '$item')
}

export function itemReference<TCollection extends string>(
  collection: TCollection,
  id: string,
): ItemReferenceValue<TCollection> {
  return { $item: true, collection, id }
}
