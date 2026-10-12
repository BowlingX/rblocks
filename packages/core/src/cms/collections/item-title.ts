import type { IntlShape } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { messages } from './collection-grid.lang.js'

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

/** An item's title for headings and confirms, `Untitled` without one. */
export function itemLabel(
  intl: IntlShape,
  collection: CollectionSchema,
  item: { draftData?: unknown },
) {
  return referencedItemLabel(intl, itemTitle(collection, item))
}

/** How a referenced item reads: its title, `Untitled` without one, `Missing item` when it no longer exists (`undefined`). */
export function referencedItemLabel(intl: IntlShape, title?: string | null) {
  if (title === undefined) return intl.formatMessage(messages.missingItem)
  return title || intl.formatMessage(messages.untitled)
}
