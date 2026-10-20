import type { CollectionWhere } from '@rblocks/core/content'
import type { CollectionSchema } from '@rblocks/core/schema'

import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult, ToolError } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'
import type { CollectionTarget } from './field-writes.js'

import { collectionClient } from './context.js'
import { collectionCall } from './failures.js'
import { readItemState } from './item-state.js'
import {
  DeleteCollectionItemMutation,
  ItemUsageCountQuery,
} from './operations.js'
import { collectionNameInput } from './schemas.js'
import { ID_INPUT, REVISION_INPUT, targetOf } from './writes.js'

const DESCRIPTION = [
  'Move an item to the trash, in a tree with every item below it. Without',
  '`confirm` it only reports what would go and changes nothing.',
  'find_collection_items with `deleted` lists the trash and',
  'restore_collection_item brings items back. The `removesReferencesIn`',
  'fields drop their references to deleted items; find_usages with `itemId`',
  'lists the documents and items counted in `usedBy`. A live item of a',
  'publishable collection stays live until someone submits the draft publish.',
].join(' ')

function deleteInput(name: z.ZodType<string>) {
  return z.object({
    collection: name,
    id: ID_INPUT,
    revision: REVISION_INPUT,
    confirm: z.boolean().optional().describe('Required to actually delete.'),
  })
}

type DeleteInput = z.infer<ReturnType<typeof deleteInput>>

const Shared = {
  id: z.string(),
  revision: z.number(),
  staysLive: z
    .boolean()
    .describe('Live until someone submits the draft publish.'),
}

const OutputSchema = z.union([
  z.object({
    confirmed: z.literal(false),
    ...Shared,
    wouldDelete: z
      .number()
      .describe('The item and the items below it; 10001 means more.'),
    removesReferencesIn: z.array(
      z.object({ collection: z.string(), field: z.string() }),
    ),
    usedBy: z
      .number()
      .describe(
        'References from documents and other items to the items that would go.',
      ),
    hint: z.string(),
  }),
  z.object({ confirmed: z.literal(true), ...Shared, note: z.string() }),
])

async function subtreeSize(
  ctx: CollectionToolsContext,
  { descriptor }: CollectionTarget,
  id: string,
) {
  if (descriptor.parentField === undefined) return 1
  const { client } = collectionClient(ctx, descriptor.name)
  return await collectionCall(() =>
    client.count({
      where: { $within: id } as CollectionWhere<CollectionSchema>,
    }),
  )
}

async function usageCount(ctx: CollectionToolsContext, id: string) {
  const data = await ctx.gql(ItemUsageCountQuery, { itemIds: [id] })
  return data.collectionItemUsages?.totalCount ?? 0
}

/** The subtree goes along, so the parent field of the item's own collection drops nothing. */
const referencesDropped = ({ descriptor }: CollectionTarget) =>
  descriptor.removedOnDelete.filter(
    (entry) =>
      entry.collection !== descriptor.name ||
      entry.field !== descriptor.parentField,
  )

async function deleteItem(ctx: CollectionToolsContext, input: DeleteInput) {
  const target = targetOf(ctx, input.collection)
  const state = await readItemState(ctx.gql, input.collection, input.id)
  if (state.deletedAt) {
    throw new ToolError(
      `Item ${input.id} is in the trash already; restore_collection_item brings it back.`,
    )
  }
  const shared = {
    id: input.id,
    revision: input.revision ?? state.revision,
    staysLive: target.descriptor.publishable && state.liveData != null,
  }
  if (!input.confirm) {
    const [wouldDelete, usedBy] = await Promise.all([
      subtreeSize(ctx, target, input.id),
      usageCount(ctx, input.id),
    ])
    return jsonResult({
      confirmed: false as const,
      ...shared,
      wouldDelete,
      removesReferencesIn: referencesDropped(target),
      usedBy,
      hint: 'Nothing was changed. Call again with "confirm": true to delete.',
    })
  }
  const data = await collectionCall(() =>
    ctx.gql(DeleteCollectionItemMutation, {
      id: input.id,
      revision: shared.revision,
    }),
  )
  return jsonResult({
    confirmed: true as const,
    ...shared,
    revision: data.deleteCollectionItem?.result?.revision ?? shared.revision,
    note: shared.staysLive
      ? 'In the trash and queued in the draft publish; it stays live until someone submits that publish.'
      : 'In the trash.',
  })
}

export function registerDeleteCollectionItemTool(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  const name = collectionNameInput(ctx.collections)
  if (!name) return
  server.registerTool(
    'delete_collection_item',
    {
      title: 'Delete a collection item',
      description: DESCRIPTION,
      inputSchema: deleteInput(name),
      outputSchema: OutputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        openWorldHint: false,
      },
    },
    (input) => deleteItem(ctx, input),
  )
}
