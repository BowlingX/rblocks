import {
  type GraphQLErrorEntry,
  GraphQLRequestError,
} from '#cms/execute-graphql.js'
import { ErrorCode } from '#errors/codes.js'
import {
  type DeletedItem,
  deletedItemsOf,
  type FieldError,
  type InvalidParent,
  invalidParentOf,
  type ValueConflict,
  valueConflictsOf,
} from '#errors/details.js'

/** Why a collection write was refused, with what the API reported about it. */
export type CollectionWriteFailure =
  | { code: typeof ErrorCode.InvalidInput; fieldErrors: readonly FieldError[] }
  | { code: typeof ErrorCode.CollectionValueTaken; conflicts: ValueConflict[] }
  | { code: typeof ErrorCode.CollectionParentInvalid; parent: InvalidParent }
  | { code: typeof ErrorCode.CollectionItemDeleted; items: DeletedItem[] }
  | { code: typeof ErrorCode.CollectionItemConflict; revision: number }
  | { code: typeof ErrorCode.CollectionCascadeTooLarge; count: number }

type FailureCode = CollectionWriteFailure['code']

type Reader<C extends FailureCode> = (
  entry: GraphQLErrorEntry,
) => Omit<Extract<CollectionWriteFailure, { code: C }>, 'code'> | null

const some = <K extends string, V>(key: K, value: V | null | undefined) =>
  value === null || value === undefined
    ? null
    : ({ [key]: value } as Record<K, V>)

const numberAt = (detail: unknown, key: string) => {
  const value = (detail as Record<string, unknown> | null)?.[key]
  return typeof value === 'number' ? value : null
}

const READERS: { [C in FailureCode]: Reader<C> } = {
  [ErrorCode.InvalidInput]: (entry) => some('fieldErrors', entry.fieldErrors),
  [ErrorCode.CollectionValueTaken]: (entry) =>
    some('conflicts', valueConflictsOf(entry.detail)),
  [ErrorCode.CollectionParentInvalid]: (entry) =>
    some('parent', invalidParentOf(entry.detail)),
  [ErrorCode.CollectionItemDeleted]: (entry) =>
    some('items', deletedItemsOf(entry.detail)),
  [ErrorCode.CollectionItemConflict]: (entry) =>
    some('revision', numberAt(entry.detail, 'revision')),
  [ErrorCode.CollectionCascadeTooLarge]: (entry) =>
    some('count', numberAt(entry.detail, 'count')),
}

const isFailureCode = (code: string | null): code is FailureCode =>
  code !== null && Object.hasOwn(READERS, code)

function failureOf(entry: GraphQLErrorEntry) {
  const { code } = entry
  if (!isFailureCode(code)) return null
  const read: Reader<FailureCode> = READERS[code]
  const payload = read(entry)
  return payload && ({ code, ...payload } as CollectionWriteFailure)
}

/** The first refusal of a collection write the API explained; null for other failures. */
export function collectionWriteFailure(error: unknown) {
  if (!(error instanceof GraphQLRequestError)) return null
  for (const entry of error.errors) {
    const failure = failureOf(entry)
    if (failure) return failure
  }
  return null
}
