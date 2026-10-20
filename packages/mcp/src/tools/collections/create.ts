import type { CollectionUniqueKey, ValueConflict } from '@rblocks/core/content'
import type { CollectionSchema } from '@rblocks/core/schema'

import { uniqueValueCheck } from '@rblocks/core/content'
import { ErrorCode } from '@rblocks/core/errors'
import { get } from 'es-toolkit/compat'
import * as z from 'zod'

import type { CollectionDescriptor } from '#registry/collections.js'
import type { ToolServer } from '#tools/guard.js'

import { projectDefaults } from '#registry/project-schema.js'
import { jsonResult, ToolError } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'

import { collectionClient } from './context.js'
import { collectionCall } from './failures.js'
import { checkItemWrites } from './field-writes.js'
import { quoted } from './read-args.js'
import { collectionNameInput } from './schemas.js'
import { DATA_INPUT, targetOf, writeNote } from './writes.js'

const MAX_ITEMS = 100

const DESCRIPTION = [
  'Add up to 100 items to a collection, all or none. Items take the top-level',
  'fields of its `dataSchema` from describe_collections; `defaultValues` fill',
  'the fields an item leaves out, and null clears a field. Reference fields',
  'take ids: assets from find_assets, pages from find_documents, items from',
  'find_collection_items. With `upsertKey`, an item whose value of that unique',
  'key an existing item holds updates that item instead, writing only the',
  'fields it names and no defaults. Items still need every required field, as a',
  'value no item holds creates one; patch_collection_item changes some fields of',
  'one item. Returns the `ids` in input order.',
].join(' ')

function createInput(name: z.ZodType<string>) {
  return z.object({
    collection: name,
    items: z.array(DATA_INPUT).min(1).max(MAX_ITEMS),
    upsertKey: z
      .string()
      .optional()
      .describe(
        'A key describe_collections lists as `unique` under `indexed`; every item must hold a value for it.',
      ),
  })
}

type CreateInput = z.infer<ReturnType<typeof createInput>>

const OutputSchema = z.object({
  ids: z.array(z.string()).describe('The item ids, in input order.'),
  created: z.number(),
  updated: z.number(),
  unchanged: z
    .number()
    .describe('Matched items that held these values already.'),
  note: z.string(),
})

const fixesFor = (key: string | undefined) => ({
  [ErrorCode.CollectionValueTaken]:
    key === undefined
      ? 'Pass `upsertKey` to update the item holding a value instead, or write another value.'
      : `Write another value; \`upsertKey\` matches items on "${key}" only.`,
})

const storedText = (value: unknown) =>
  String(
    typeof value === 'object' && value !== null && 'id' in value
      ? value.id
      : value,
  )

const itemLabel = (index: number) => `items[${index}]`

/** Conflicts name the value only, so the item is the first one writing it. */
const conflictAt =
  (bags: readonly Record<string, unknown>[]) =>
  ({ field, value }: ValueConflict) => {
    const index = bags.findIndex((bag) => storedText(get(bag, field)) === value)
    return index < 0 ? undefined : itemLabel(index)
  }

const uniqueKeys = (descriptor: CollectionDescriptor) =>
  descriptor.indexed.filter((entry) => entry.unique).map((entry) => entry.key)

function uniqueKey(descriptor: CollectionDescriptor, key: string | undefined) {
  if (key === undefined) return
  const unique = uniqueKeys(descriptor)
  if (unique.includes(key)) return key
  throw new ToolError(
    unique.length > 0
      ? `"${key}" is not a unique key of collection "${descriptor.name}"; its unique keys are ${quoted(unique)}.`
      : `Collection "${descriptor.name}" has no unique key to match items on; leave out \`upsertKey\`.`,
  )
}

/** Repeated unique values and empty upsert keys; a key the item leaves out is a missing required field, which the field checks report. */
function keyProblems(
  items: readonly Record<string, unknown>[],
  keys: readonly string[],
  upsertKey: string | undefined,
) {
  const checks = keys.map(
    (key) =>
      [
        key,
        uniqueValueCheck(itemLabel, { upsertKey: key === upsertKey }),
      ] as const,
  )
  const messages = items.map((item, index) =>
    checks.flatMap(([key, check]) => {
      const value = get(item, key)
      const message = value === undefined ? null : check(value, index)
      return message ? [`"${key}": ${message}`] : []
    }),
  )
  return (index: number) => messages[index]!
}

async function createItems(ctx: CollectionToolsContext, input: CreateInput) {
  const target = targetOf(ctx, input.collection)
  const key = uniqueKey(target.descriptor, input.upsertKey)
  const bags = input.items.map((item) => ({
    ...(key === undefined && projectDefaults(target.schema.defaultValues)),
    ...item,
  }))
  await checkItemWrites(ctx, target, bags, {
    whole: true,
    label: itemLabel,
    problemsOf: keyProblems(bags, uniqueKeys(target.descriptor), key),
  })
  const { client } = collectionClient(ctx, input.collection)
  const result = await collectionCall(
    () =>
      client.import(
        bags,
        key === undefined
          ? {}
          : { upsert: key as CollectionUniqueKey<CollectionSchema> },
      ),
    { fixes: fixesFor(key), label: itemLabel, conflictAt: conflictAt(bags) },
  )
  const changed = result.created + result.updated > 0
  return jsonResult({
    ...result,
    note: changed
      ? writeNote(target.descriptor)
      : 'Nothing changed: every item holds these values already.',
  })
}

export function registerCreateCollectionItemsTool(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  const name = collectionNameInput(ctx.collections)
  if (!name) return
  server.registerTool(
    'create_collection_items',
    {
      title: 'Create collection items',
      description: DESCRIPTION,
      inputSchema: createInput(name),
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (input) => createItems(ctx, input),
  )
}
