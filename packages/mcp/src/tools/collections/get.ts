import type { ExpandEntry } from '@rblocks/core/content'
import type { CollectionSchema } from '@rblocks/core/schema'

import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult, ToolError } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'

import { collectionClient } from './context.js'
import { collectionCall } from './failures.js'
import { rawItem, readItemState } from './item-state.js'
import { checkReads, withFields } from './read-args.js'
import {
  collectionNameInput,
  EXPAND_INPUT,
  FIELDS_INPUT,
  ItemSchema,
  LIVE_INPUT,
} from './schemas.js'

const DESCRIPTION = [
  'Read one item by id, its draft by default, with `expand` as in',
  'find_collection_items. An item in the trash comes back with `deletedAt`,',
  'one whose stored data no longer fits the schema with its raw `data` and',
  'the `issues`. Its `revision` guards patch, delete and restore.',
].join(' ')

function getInput(name: z.ZodType<string>) {
  return z.object({
    collection: name,
    id: z.string().describe('An item id from find_collection_items.'),
    fields: FIELDS_INPUT,
    expand: EXPAND_INPUT,
    live: LIVE_INPUT,
  })
}

type GetInput = z.infer<ReturnType<typeof getInput>>

const OutputSchema = z.object({ item: ItemSchema })

async function storedItem(
  ctx: CollectionToolsContext,
  input: GetInput,
  issues: string | undefined,
) {
  const state = await readItemState(ctx.gql, input.collection, input.id)
  const live = input.live ?? false
  if (live && state.liveData == null) {
    throw new ToolError(
      `Item ${input.id} is not live; read it without \`live\` for its draft.`,
    )
  }
  return {
    ...withFields(rawItem(state, { live }), input.fields),
    ...(issues ? { issues } : {}),
  }
}

async function getItem(ctx: CollectionToolsContext, input: GetInput) {
  checkReads(ctx.registry[input.collection]!, input)
  const { client, invalid } = collectionClient(ctx, input.collection, {
    live: input.live ?? false,
  })
  const page = await collectionCall(() =>
    client.find({
      where: { $id: input.id },
      ...(input.fields ? { fields: input.fields } : {}),
      ...(input.expand
        ? { expand: input.expand as ExpandEntry<CollectionSchema>[] }
        : {}),
      first: 1,
    }),
  )
  const item =
    page.items[0] ??
    (await storedItem(
      ctx,
      input,
      invalid.find((entry) => entry.id === input.id)?.issues,
    ))
  return jsonResult({ item })
}

export function registerGetCollectionItemTool(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  const name = collectionNameInput(ctx.collections)
  if (!name) return
  server.registerTool(
    'get_collection_item',
    {
      title: 'Get a collection item',
      description: DESCRIPTION,
      inputSchema: getInput(name),
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (input) => getItem(ctx, input),
  )
}
