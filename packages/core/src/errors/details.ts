import { hasStringFields } from '#utils/has-string-fields.js'

export interface FieldError {
  /** Dotted path into the submitted input; empty for the whole input. */
  path: string
  message: string
}

/** A unique value of an item that another item holds. */
export interface ValueConflict {
  /** The item whose value is taken. */
  itemId: string
  /** The indexed field key, dot-separated for nested fields. */
  field: string
  value: string
  /** Whether the taken value is a reference id. */
  ref: boolean
  holderId: string
  holderTitle: string | null
}

const PARENT_REASONS = ['self', 'missing', 'cycle', 'depth'] as const

/** Why a write named an unfitting tree parent. */
export interface InvalidParent {
  field: string
  reason: (typeof PARENT_REASONS)[number]
  ids: string[]
}

/** An item in the trash that a write needed. */
export interface DeletedItem {
  itemId: string
  title: string | null
  /** The position of the write in a batch that named it. */
  index?: number
}

const FIELD_ERROR_KEYS = ['path', 'message'] as const
const CONFLICT_KEYS = ['itemId', 'field', 'value', 'holderId'] as const
const DELETED_KEYS = ['itemId'] as const
const PARENT_KEYS = ['field', 'reason'] as const

const isParentReason = (reason: string): reason is InvalidParent['reason'] =>
  PARENT_REASONS.some((known) => known === reason)

const entriesOf = <T>(
  value: unknown,
  isEntry: (entry: unknown) => entry is T,
) => {
  const entries = Array.isArray(value)
    ? value.filter((entry) => isEntry(entry))
    : []
  return entries.length > 0 ? entries : null
}

/** The entries of an `INVALID_INPUT` error's `fieldErrors`; null without any. */
export const fieldErrorsOf = (value: unknown) =>
  entriesOf(value, (entry): entry is FieldError =>
    hasStringFields(entry, FIELD_ERROR_KEYS),
  )

/** The entries of a `COLLECTION_VALUE_TAKEN` detail; null without any. */
export const valueConflictsOf = (detail: unknown) =>
  entriesOf(detail, (entry): entry is ValueConflict =>
    hasStringFields(entry, CONFLICT_KEYS),
  )

/** The entries of a `COLLECTION_ITEM_DELETED` detail; null without any. */
export const deletedItemsOf = (detail: unknown) =>
  entriesOf(detail, (entry): entry is DeletedItem =>
    hasStringFields(entry, DELETED_KEYS),
  )

/** The parent problem of a `COLLECTION_PARENT_INVALID` detail; null without one. */
export function invalidParentOf(detail: unknown) {
  if (!hasStringFields(detail, PARENT_KEYS)) return null
  const { field, reason } = detail
  if (!isParentReason(reason)) return null
  const { ids } = detail as { ids?: unknown }
  return {
    field,
    reason,
    ids: Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [],
  }
}
