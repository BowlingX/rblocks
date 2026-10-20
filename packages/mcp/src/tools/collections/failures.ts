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

import { indented, issueLines } from '#edit/issue-lines.js'
import { problemSummary } from '#tools/edit-core.js'
import { maskedBackendMessage } from '#tools/failure-text.js'
import { ToolError } from '#tools/result.js'

/** What to do about a refusal, by error code. */
type CollectionFixes = Readonly<Partial<Record<string, string>>>

interface CollectionCallOptions {
  /** Override the shared fixes. */
  fixes?: CollectionFixes
  /** Names the input item at a batch index; field errors of one item name their field only. */
  label?: (index: number) => string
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

function fieldPlace(path: string, label: CollectionCallOptions['label']) {
  if (!label) return path ? `"${path}"` : 'the item'
  const [index, ...rest] = path.split('.')
  const item = label(Number(index))
  return rest.length > 0 ? `${item}: "${rest.join('.')}"` : item
}

const titled = (id: string, title: string | null) =>
  title ? `${id} ("${title}")` : id

const PARENT_REASONS: Record<InvalidParent['reason'], string> = {
  self: 'an item cannot be its own parent',
  missing: 'the parent is not an item of this collection, or is in the trash',
  cycle: 'the parent sits below the item itself',
  depth: 'the tree would grow deeper than 64 levels',
}

const DETAILS: { [C in Code]: Detail<C> } = {
  [ErrorCode.InvalidInput]: ({ fieldErrors }, { label }) =>
    fieldErrors.map(
      ({ path, message }) => `${fieldPlace(path, label)}: ${message}`,
    ),
  [ErrorCode.CollectionValueTaken]: ({ conflicts }, { conflictAt }) =>
    conflicts.map(
      (conflict) =>
        `${at(conflictAt?.(conflict))}"${conflict.field}" ${JSON.stringify(conflict.value)} is held by item ${titled(conflict.holderId, conflict.holderTitle)}`,
    ),
  [ErrorCode.CollectionParentInvalid]: ({ parent }) => [
    `"${parent.field}" of item ${parent.ids.join(', ')}: ${PARENT_REASONS[parent.reason]}`,
  ],
  [ErrorCode.CollectionItemDeleted]: ({ items }, { label }) =>
    items.map(
      (item) =>
        `${at(item.index === undefined ? undefined : label?.(item.index))}item ${titled(item.itemId, item.title)} is in the trash`,
    ),
  [ErrorCode.CollectionItemConflict]: ({ revision }) => [
    `the item is at revision ${revision} now`,
  ],
  [ErrorCode.CollectionCascadeTooLarge]: ({ count }) => [
    `it would change ${count} items`,
  ],
}

function failureOf(error: unknown, options: CollectionCallOptions) {
  if (error instanceof z.ZodError) {
    return new ToolError(problemSummary(issueLines(error.issues)))
  }
  if (error instanceof WrittenItemUnfitError) {
    return new ToolError(
      `Saved, but item ${error.itemId} no longer fits collection "${error.collection}"; patch these fields to repair it:\n${indented(issueLines(error.issues.issues))}`,
    )
  }
  if (!(error instanceof GraphQLRequestError)) return null
  const text = maskedBackendMessage(error)
  if (!text) return null
  const failure = collectionWriteFailure(error)
  const details = failure
    ? (DETAILS[failure.code] as Detail<Code>)(failure, options)
    : []
  if (failure?.code === ErrorCode.InvalidInput) {
    return new ToolError(problemSummary(details))
  }
  const advice = new Set(
    error.errors.flatMap((entry) => {
      const fix =
        entry.code && (options.fixes?.[entry.code] ?? FIXES[entry.code])
      return fix ? [fix] : []
    }),
  )
  return new ToolError(
    [[text, ...advice].join(' '), indented(details)].filter(Boolean).join('\n'),
  )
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
