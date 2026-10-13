import type { IntlShape } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { messages } from './collection-grid.lang.js'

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

/** A referenced item's title; `Untitled` without one, `Missing item` for `undefined`. */
export function referencedItemLabel(intl: IntlShape, title?: string | null) {
  if (title === undefined) return intl.formatMessage(messages.missingItem)
  return title || intl.formatMessage(messages.untitled)
}

/** The titles from the tree root down to an item, such as `Travel / Islands`. */
export const itemPathLabel = (
  intl: IntlShape,
  titles: readonly (string | null | undefined)[],
) => titles.map((title) => referencedItemLabel(intl, title)).join(' / ')

/** `itemPathLabel` of a row read with its ancestors, leaving out unreadable ones. */
export const rowPathLabel = (
  intl: IntlShape,
  row: {
    draftTitle?: string | null
    ancestorsList?: readonly ({ draftTitle?: string | null } | null)[] | null
  },
) =>
  itemPathLabel(intl, [
    ...(row.ancestorsList ?? []).flatMap((above) =>
      above ? [above.draftTitle] : [],
    ),
    row.draftTitle,
  ])
