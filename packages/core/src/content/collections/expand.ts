import type * as z from 'zod'

import type { ItemReferenceValue } from '#fields/reference/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import { isItemReference } from '#fields/reference/helpers.js'
import { referenceTarget } from '#fields/reference/reference.js'

/** The collections the reference `fields` of a collection point at, e.g. to tag cached reads that expand them. */
export function referencedCollections(
  collection: CollectionSchema,
  fields: readonly string[],
) {
  return fields.flatMap(
    (field) =>
      referenceTarget(collection.fields.shape[field] as z.ZodType) ?? [],
  )
}

/** The item with each reference in its `fields` carrying what `itemOf` finds for it under `item`. */
export function withReferencedItems<T extends { data: object }>(
  item: T,
  fields: readonly string[],
  itemOf: (reference: ItemReferenceValue) => unknown,
) {
  if (fields.length === 0) return item
  const data = item.data as Record<string, unknown>
  const withItem = (value: unknown) =>
    isItemReference(value) ? { ...value, item: itemOf(value) } : value
  return {
    ...item,
    data: {
      ...data,
      ...Object.fromEntries(
        fields.map((field) => {
          const value = data[field]
          return [
            field,
            Array.isArray(value)
              ? value.map((entry) => withItem(entry))
              : withItem(value),
          ]
        }),
      ),
    },
  }
}
