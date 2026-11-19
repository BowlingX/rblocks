import type { IntlShape } from 'react-intl'

import { isNil } from 'es-toolkit'

import type { LinkFieldValue } from '#fields/link/types.js'

import { documentLocation } from '#cms/references/group-usages.js'
import { isLinkValue } from '#fields/link/helpers.js'
import { isItemReference } from '#fields/reference/helpers.js'

import type { CollectionField } from './collection-fields.js'
import type { CollectionRow } from './collection-row.js'

import { messages } from './collection-grid.lang.js'
import { referencedItemLabel } from './item-title.js'

export const fieldValue = (row: CollectionRow, key: string) =>
  (row.draftData as Record<string, unknown> | null)?.[key]

/** A plain field's cell text; null for empty values and unchecked booleans. */
export function formatField(
  intl: IntlShape,
  field: CollectionField,
  value: unknown,
) {
  if (isNil(value) || value === '') return null
  if (field.kind === 'number') return intl.formatNumber(Number(value))
  if (field.kind === 'boolean') {
    return value ? intl.formatMessage(messages.yes) : null
  }
  return String(value)
}

function referencedTitle(row: CollectionRow, id: string) {
  const item = row.references?.nodes
    .map((node) => (node && 'item' in node ? node.item : null))
    .find((candidate) => candidate?.rowId === id && !candidate.deletedAt)
  return item ? (item.draftTitle ?? null) : undefined
}

function linkedPath(row: CollectionRow, link: LinkFieldValue) {
  const location = row.references?.nodes
    .map((node) =>
      node && 'document' in node ? documentLocation(node.document) : null,
    )
    .find((candidate) => candidate?.documentId === link.id)
  return location?.slugPath ?? link.slugPath
}

/** Linked pages by path and referenced items by title, comma separated. */
export function referenceLabel(
  intl: IntlShape,
  field: CollectionField,
  row: CollectionRow,
) {
  const markers = [fieldValue(row, field.key)].flat()
  const labels =
    field.kind === 'link'
      ? markers
          .filter((marker) => isLinkValue(marker))
          .map((marker) => linkedPath(row, marker))
      : markers
          .filter((marker) => isItemReference(marker))
          .map((marker) =>
            referencedItemLabel(intl, referencedTitle(row, marker.id)),
          )
  return labels.join(', ') || null
}
