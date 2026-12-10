import { iteratePages } from '@rblocks/core/internal/content/page.js'
import * as z from 'zod'

import { pageOf } from '#tools/paging.js'
import { jsonResult, ToolError } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'

import { collectionCall } from './failures.js'
import { isLive, readItemState, usageCount } from './item-state.js'
import { itemTool } from './item-tool.js'
import {
  CollectionTrashStateQuery,
  EmptyCollectionTrashMutation,
  PurgeCollectionItemMutation,
} from './operations.js'
import {
  CONFIRM_INPUT,
  ID_INPUT,
  REVISION_INPUT,
  USED_BY_OUTPUT,
} from './writes.js'

const DESCRIPTION = [
  'Delete trashed items for good: the one named by `id`, or without `id`',
  'every item in the trash of the collection. Without `confirm` it only',
  'reports what would go and changes nothing. Nothing can be restored',
  'afterwards and references to the items then read as missing; find_usages',
  'with `itemId` lists what is counted in `usedBy`. An item of a publishable',
  'collection that is still live stays in the trash until someone submits',
  'the draft publish.',
].join(' ')

function purgeInput(name: z.ZodType<string>) {
  return z.strictObject({
    collection: name,
    id: ID_INPUT.optional().describe(
      'An item id from find_collection_items with `deleted`. Leave out to empty the whole trash of the collection.',
    ),
    revision: REVISION_INPUT,
    confirm: CONFIRM_INPUT,
  })
}

type PurgeInput = z.infer<ReturnType<typeof purgeInput>>

const Shared = {
  id: z.string().nullable().describe('Null for the whole trash.'),
  staysLive: z
    .number()
    .describe('Trashed items left in place because they are still live.'),
}

const OutputSchema = z.union([
  z.object({
    confirmed: z.literal(false),
    ...Shared,
    wouldDelete: z.number(),
    usedBy: USED_BY_OUTPUT,
    hint: z.string(),
  }),
  z.object({ confirmed: z.literal(true), ...Shared, deleted: z.number() }),
])

const HINT =
  'Nothing was changed. Call again with "confirm": true to delete permanently; this cannot be undone.'

async function purgeItem(
  ctx: CollectionToolsContext,
  input: PurgeInput,
  id: string,
) {
  const state = await readItemState(ctx.gql, input.collection, id)
  if (!state.deletedAt) {
    throw new ToolError(
      `Item ${id} is not in the trash; delete_collection_item moves it there first.`,
    )
  }
  if (isLive(state)) {
    throw new ToolError(
      `Item ${id} is still live; it can be deleted permanently once someone submitted the draft publish.`,
    )
  }
  const shared = { id, staysLive: 0 }
  if (!input.confirm) {
    return jsonResult({
      confirmed: false as const,
      ...shared,
      wouldDelete: 1,
      usedBy: await usageCount(ctx.gql, [id]),
      hint: HINT,
    })
  }
  await collectionCall(() =>
    ctx.gql(PurgeCollectionItemMutation, {
      id,
      revision: input.revision ?? state.revision,
    }),
  )
  return jsonResult({ confirmed: true as const, ...shared, deleted: 1 })
}

/** The trashed items of `collection`: the ids that can go and the number that stays live. */
async function readTrash(ctx: CollectionToolsContext, collection: string) {
  const rows = iteratePages(async (after) => {
    const data = await collectionCall(() =>
      ctx.gql(CollectionTrashStateQuery, { collection, after }),
    )
    return pageOf(data.trash, (row) => row)
  })
  const purgeable: string[] = []
  let staysLive = 0
  for await (const row of rows) {
    if (isLive(row)) staysLive += 1
    else purgeable.push(row.rowId)
  }
  return { purgeable, staysLive }
}

async function emptyTrash(ctx: CollectionToolsContext, collection: string) {
  const data = await collectionCall(() =>
    ctx.gql(EmptyCollectionTrashMutation, { collection }),
  )
  const { staysLive } = await readTrash(ctx, collection)
  return jsonResult({
    confirmed: true as const,
    id: null,
    staysLive,
    deleted: data.emptyCollectionTrash?.result ?? 0,
  })
}

async function purgeItems(ctx: CollectionToolsContext, input: PurgeInput) {
  if (input.id !== undefined) return purgeItem(ctx, input, input.id)
  if (input.revision !== undefined) {
    throw new ToolError('`revision` names one item; pass its `id` with it.')
  }
  if (input.confirm) return emptyTrash(ctx, input.collection)
  const { purgeable, staysLive } = await readTrash(ctx, input.collection)
  return jsonResult({
    confirmed: false as const,
    id: null,
    staysLive,
    wouldDelete: purgeable.length,
    usedBy: purgeable.length > 0 ? await usageCount(ctx.gql, purgeable) : 0,
    hint: HINT,
  })
}

export const purgeCollectionItems = itemTool({
  name: 'purge_collection_items',
  title: 'Delete trashed collection items permanently',
  description: DESCRIPTION,
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
    openWorldHint: false,
  },
  input: purgeInput,
  output: OutputSchema,
  handle: (ctx) => (input) => purgeItems(ctx, input),
})
