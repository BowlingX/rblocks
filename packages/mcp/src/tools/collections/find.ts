import type { CollectionSortKey, ExpandEntry } from '@rblocks/core/content'
import type { CollectionSchema } from '@rblocks/core/schema'

import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { PAGE_INPUT, pageArgs, pageOf } from '#tools/paging.js'
import { jsonResult, ToolError } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'

import { collectionClient } from './context.js'
import { collectionCall } from './failures.js'
import { rawItem } from './item-state.js'
import { withLinkDocumentIds } from './link-where.js'
import { DeletedCollectionItemsQuery } from './operations.js'
import { checkReads, withFields } from './read-args.js'
import {
  collectionNameInput,
  EXPAND_INPUT,
  FIELDS_INPUT,
  InvalidItemsSchema,
  ItemSchema,
  LIVE_INPUT,
} from './schemas.js'
import { targetOf } from './writes.js'

const COUNT_CAP = 10_000

const TRASH_EXCLUDES = [
  'where',
  'orderBy',
  'direction',
  'search',
  'expand',
  'live',
  'count',
] as const

const DESCRIPTION = [
  'Find items of a collection, drafts by default. `where` maps keys from',
  'describe_collections (`indexed`, `systemKeys`) to a value or to conditions',
  'that must all hold: `eq`, `ne`, `in` and `notIn` (up to 500 values), `gt`,',
  '`gte`, `lt`, `lte` and `exists`; lists also take `all`, tree references',
  '`within`. A plain value means `eq`, `null` an empty single value. `$or` (2',
  'to 8 objects) and `$not` combine conditions one level deep, at most 16 in',
  'all. `orderBy` takes a `sortKeys` entry; a `search` without it ranks by',
  'relevance and returns one page. Stored references read',
  '`{ "$item": true, "collection", "id" }`; write them as the id, and page',
  'links as the page row id from find_documents.',
].join(' ')

function findInput(name: z.ZodType<string>) {
  return z.object({
    collection: name,
    where: z
      .record(z.string(), z.unknown())
      .optional()
      .describe('Conditions on indexed and `$` keys.'),
    orderBy: z.string().optional().describe('A `sortKeys` entry.'),
    direction: z.enum(['asc', 'desc']).optional(),
    search: z
      .string()
      .min(1)
      .max(200)
      .optional()
      .describe('Fulltext search; the last word matches as a prefix.'),
    fields: FIELDS_INPUT,
    expand: EXPAND_INPUT,
    live: LIVE_INPUT,
    deleted: z
      .boolean()
      .optional()
      .describe(
        'List the trash instead, most recently deleted first; takes only `fields`, `limit` and `cursor`.',
      ),
    count: z
      .boolean()
      .optional()
      .describe(
        `Also count the matches, up to ${COUNT_CAP} (more reads ${COUNT_CAP + 1}).`,
      ),
    ...PAGE_INPUT,
  })
}

type FindInput = z.infer<ReturnType<typeof findInput>>

const OutputSchema = z.object({
  items: z.array(ItemSchema),
  invalid: InvalidItemsSchema,
  nextCursor: z.string().nullable(),
  total: z.number().optional(),
})

async function findTrash(ctx: CollectionToolsContext, input: FindInput) {
  const excluded = TRASH_EXCLUDES.filter(
    (key) => input[key] !== undefined && input[key] !== false,
  )
  if (excluded.length > 0) {
    throw new ToolError(
      `\`deleted\` lists the trash, most recently deleted first; leave out ${excluded.map((key) => `\`${key}\``).join(', ')}.`,
    )
  }
  const data = await collectionCall(() =>
    ctx.gql(DeletedCollectionItemsQuery, {
      collection: input.collection,
      ...pageArgs(input),
    }),
  )
  const { items, nextCursor } = pageOf(data.deletedCollectionItems, (state) =>
    withFields(rawItem(state), input.fields),
  )
  return jsonResult({ items, nextCursor })
}

async function findItems(ctx: CollectionToolsContext, input: FindInput) {
  if (input.deleted) return findTrash(ctx, input)
  checkReads(ctx.registry[input.collection]!, input)
  const { client, invalid } = collectionClient(ctx, input.collection, {
    live: input.live ?? false,
  })
  const where = await withLinkDocumentIds(
    ctx.gql,
    targetOf(ctx, input.collection).descriptor,
    input.where ?? {},
  )
  const filter = { where, search: input.search ?? '' }
  const [page, total] = await collectionCall(() =>
    Promise.all([
      client.find({
        ...filter,
        ...(input.orderBy
          ? { orderBy: input.orderBy as CollectionSortKey<CollectionSchema> }
          : {}),
        ...(input.direction ? { direction: input.direction } : {}),
        ...(input.fields ? { fields: input.fields } : {}),
        ...(input.expand
          ? { expand: input.expand as ExpandEntry<CollectionSchema>[] }
          : {}),
        ...pageArgs(input),
      }),
      input.count ? client.count({ ...filter, cap: COUNT_CAP }) : undefined,
    ]),
  )
  return jsonResult({
    items: page.items,
    ...(invalid.length > 0 ? { invalid } : {}),
    nextCursor: page.nextCursor,
    ...(total === undefined ? {} : { total }),
  })
}

export function registerFindCollectionItemsTool(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  const name = collectionNameInput(ctx.collections)
  if (!name) return
  server.registerTool(
    'find_collection_items',
    {
      title: 'Find collection items',
      description: DESCRIPTION,
      inputSchema: findInput(name),
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (input) => findItems(ctx, input),
  )
}
