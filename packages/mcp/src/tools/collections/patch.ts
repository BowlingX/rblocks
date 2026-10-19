import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'

import { collectionClient } from './context.js'
import { collectionCall } from './failures.js'
import { checkItemWrites } from './field-writes.js'
import { collectionNameInput, ItemSchema } from './schemas.js'
import {
  DATA_INPUT,
  ID_INPUT,
  REVISION_INPUT,
  targetOf,
  writeNote,
} from './writes.js'

const DESCRIPTION = [
  "Replace the top-level fields `patch` names in an item's draft and keep the",
  'others; null removes a field, or stores null where the field takes it.',
  'Values follow the `dataSchema` of describe_collections, references as ids.',
  'A nested change rewrites the whole top-level field, so read the item',
  'first. In a tree, patching the parent field moves the item below another',
  'item and patching the slug field renames the path of its subtree.',
].join(' ')

function patchInput(name: z.ZodType<string>) {
  return z.object({
    collection: name,
    id: ID_INPUT,
    revision: REVISION_INPUT,
    patch: DATA_INPUT.refine((patch) => Object.keys(patch).length > 0, {
      error: 'Name at least one field.',
    }),
  })
}

type PatchInput = z.infer<ReturnType<typeof patchInput>>

const OutputSchema = z.object({ item: ItemSchema, note: z.string() })

async function patchItem(ctx: CollectionToolsContext, input: PatchInput) {
  const target = targetOf(ctx, input.collection)
  await checkItemWrites(ctx, target, [input.patch], { whole: false })
  const { client } = collectionClient(ctx, input.collection)
  const item = await collectionCall(() =>
    client.patch(input.id, input.patch, input.revision),
  )
  return jsonResult({ item, note: writeNote(target.descriptor) })
}

export function registerPatchCollectionItemTool(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  const name = collectionNameInput(ctx.collections)
  if (!name) return
  server.registerTool(
    'patch_collection_item',
    {
      title: 'Patch a collection item',
      description: DESCRIPTION,
      inputSchema: patchInput(name),
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (input) => patchItem(ctx, input),
  )
}
