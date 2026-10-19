import { GraphQLRequestError } from '@rblocks/core/cms'
import {
  type CollectionWriteFailure,
  collectionWriteFailure,
  type InvalidParent,
  type ValueConflict,
  WrittenItemUnfitError,
} from '@rblocks/core/content'
import { ErrorCode } from '@rblocks/core/errors'
import * as z from 'zod'

import { maskedBackendMessage } from '#tools/failure-text.js'
import { ToolError } from '#tools/result.js'

/** What to do about a refusal, by error code. */
type CollectionFixes = Readonly<Partial<Record<string, string>>>

interface CollectionCallOptions {
  /** Override the shared fixes. */
  fixes?: CollectionFixes
  /** Where a field error of a batch points in the tool input; its own path by default. */
  fieldPath?: (path: string) => string
  /** The input item a unique value conflict comes from, in a batch. */
  conflictAt?: (conflict: ValueConflict) => string | undefined
}

const UNSYNCED_FIX = 'list_collections shows whether a collection is `synced`.'

const FIXES: CollectionFixes = {
  [ErrorCode.ContentRequestInvalid]:
    'describe_collections lists the `indexed`, `systemKeys` and `sortKeys` of each collection.',
  [ErrorCode.ContentCursorStale]: 'Start again without `cursor`.',
  [ErrorCode.CollectionUnknown]: UNSYNCED_FIX,
  [ErrorCode.CollectionRetired]: UNSYNCED_FIX,
  [ErrorCode.CollectionItemConflict]:
    'Read it again with get_collection_item, or leave out `revision`.',
  [ErrorCode.CollectionItemDeleted]:
    'restore_collection_item brings an item back from the trash.',
  [ErrorCode.CollectionItemMissing]:
    'find_collection_items lists the ids of a collection.',
  [ErrorCode.CollectionValueTaken]:
    'Write another value, or change the item that holds it.',
  [ErrorCode.CollectionCascadeTooLarge]:
    'Delete its subtrees first; find_collection_items with `where: {"$within": "<id>"}` lists them.',
  [ErrorCode.RestoreParentMissing]:
    'Pass `parent`: an item of this collection, or null for the top level.',
}

type Code = CollectionWriteFailure['code']

type Detail<C extends Code> = (
  failure: Extract<CollectionWriteFailure, { code: C }>,
  options: CollectionCallOptions,
) => string[]

const at = (place: string | undefined) => (place ? `${place}: ` : '')

const titled = (id: string, title: string | null) =>
  title ? `${id} ("${title}")` : id

const PARENT_REASONS: Record<InvalidParent['reason'], string> = {
  self: 'an item cannot be its own parent',
  missing: 'not an item of this collection',
  cycle: 'it sits below the item itself',
  depth: 'the tree would grow too deep',
}

const DETAILS: { [C in Code]: Detail<C> } = {
  [ErrorCode.InvalidInput]: ({ fieldErrors }, { fieldPath }) =>
    fieldErrors.map(
      ({ path, message }) =>
        `${(fieldPath?.(path) ?? path) || 'the item'}: ${message}`,
    ),
  [ErrorCode.CollectionValueTaken]: ({ conflicts }, { conflictAt }) =>
    conflicts.map(
      (conflict) =>
        `${at(conflictAt?.(conflict))}"${conflict.field}" ${JSON.stringify(conflict.value)} is held by item ${titled(conflict.holderId, conflict.holderTitle)}`,
    ),
  [ErrorCode.CollectionParentInvalid]: ({ parent }) => [
    `"${parent.field}" ${parent.ids.join(', ')}: ${PARENT_REASONS[parent.reason]}`,
  ],
  [ErrorCode.CollectionItemDeleted]: ({ items }, { fieldPath }) =>
    items.map(
      (item) =>
        `${at(item.index === undefined ? undefined : fieldPath?.(String(item.index)))}item ${titled(item.itemId, item.title)} is in the trash`,
    ),
  [ErrorCode.CollectionItemConflict]: ({ revision }) => [
    `the item is at revision ${revision} now`,
  ],
  [ErrorCode.CollectionCascadeTooLarge]: ({ count }) => [
    `it would change ${count} items`,
  ],
}

function detailsOf(error: GraphQLRequestError, options: CollectionCallOptions) {
  const failure = collectionWriteFailure(error)
  if (!failure) return []
  const detail = DETAILS[failure.code] as Detail<Code>
  return detail(failure, options)
}

function failureOf(error: unknown, options: CollectionCallOptions) {
  if (error instanceof z.ZodError) return new ToolError(z.prettifyError(error))
  if (error instanceof WrittenItemUnfitError) {
    return new ToolError(
      `Saved, but item ${error.itemId} no longer fits collection "${error.collection}"; patch these fields to repair it:\n${z.prettifyError(error.issues)}`,
    )
  }
  if (!(error instanceof GraphQLRequestError)) return null
  const text = maskedBackendMessage(error)
  if (!text) return null
  const advice = new Set(
    error.errors.flatMap((entry) => {
      const fix =
        entry.code && (options.fixes?.[entry.code] ?? FIXES[entry.code])
      return fix ? [fix] : []
    }),
  )
  const details = detailsOf(error, options).map((line) => `  ${line}`)
  return new ToolError([[text, ...advice].join(' '), ...details].join('\n'))
}

/** Runs a collection request, turning refusals and invalid input into a text that names the fix. */
export async function collectionCall<T>(
  run: () => Promise<T>,
  options: CollectionCallOptions = {},
) {
  try {
    return await run()
  } catch (error) {
    throw failureOf(error, options) ?? error
  }
}
