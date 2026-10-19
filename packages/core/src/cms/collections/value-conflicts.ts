import type { IntlShape } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { ErrorCode } from '#errors'
import {
  invalidParentOf,
  type ValueConflict,
  valueConflictsOf,
} from '#errors/details.js'
import { extractErrorDetail } from '#errors/extract-error-code.js'
import { fieldErrorsSchema } from '#ui/form/json-form'

import { messages } from './collections-view.lang.js'
import { referencedItemLabel } from './item-title.js'

export type { ValueConflict } from '#errors/details.js'

/** The unique values another item holds, from a failed write; null when it failed otherwise. */
export const valueConflicts = (error: unknown) =>
  valueConflictsOf(extractErrorDetail(error, ErrorCode.CollectionValueTaken))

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
export const invalidParentField = (error: unknown) =>
  invalidParentOf(extractErrorDetail(error, ErrorCode.CollectionParentInvalid))
    ?.field ?? null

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
