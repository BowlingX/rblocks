import type { IntlShape } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { ErrorCode } from '#errors'
import { extractErrorDetail } from '#errors/extract-error-code.js'
import { fieldErrorsSchema } from '#ui/form/json-form'
import { hasStringFields } from '#utils/has-string-fields.js'

import { messages } from './collections-view.lang.js'
import { referencedItemLabel } from './item-title.js'

/** A unique value of an item that another item holds. */
export interface ValueConflict {
  /** The item whose value is taken. */
  itemId: string
  /** The indexed field key, dot-separated for nested fields. */
  field: string
  value: string
  /** Whether the taken value is a reference id. */
  ref: boolean
  holderTitle: string | null
}

const CONFLICT_KEYS = ['itemId', 'field', 'value'] as const

/** The unique values another item holds, from a failed write; null when it failed otherwise. */
export function valueConflicts(error: unknown) {
  const detail = extractErrorDetail(error, ErrorCode.CollectionValueTaken)
  if (!Array.isArray(detail)) return null
  const conflicts = detail.filter((entry): entry is ValueConflict =>
    hasStringFields(entry, CONFLICT_KEYS),
  )
  return conflicts.length > 0 ? conflicts : null
}

/** The value a conflicting field held; for the slug field, the last segment of the taken slug path. */
export function wantedValue(
  collection: CollectionSchema,
  { field, value }: ValueConflict,
) {
  return field === collection.slugField
    ? value.slice(value.lastIndexOf('/') + 1)
    : value
}

/** The parent field a failed write named an unfitting parent in; null when it failed otherwise. */
export function invalidParentField(error: unknown) {
  const detail = extractErrorDetail(error, ErrorCode.CollectionParentInvalid)
  return hasStringFields(detail, ['field'] as const) ? detail.field : null
}

/** Field errors naming the item that holds each taken value, at the conflicting field or `pathOf` it. */
export function conflictErrorSchema(
  intl: IntlShape,
  conflicts: readonly ValueConflict[],
  pathOf: (conflict: ValueConflict) => string = (conflict) => conflict.field,
) {
  return fieldErrorsSchema(
    conflicts.map((conflict) => ({
      path: pathOf(conflict),
      message: intl.formatMessage(messages.valueTaken, {
        holder: referencedItemLabel(intl, conflict.holderTitle),
      }),
    })),
  )
}
