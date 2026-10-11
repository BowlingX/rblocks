import type { CollectionSchema } from '#schema/collection.js'

/** The item's title field, or an empty string. */
export function itemTitle(
  collection: CollectionSchema,
  item: { draftData?: unknown },
) {
  const value = (item.draftData as Record<string, unknown> | null)?.[
    collection.titleField
  ]
  return typeof value === 'string' ? value : ''
}
