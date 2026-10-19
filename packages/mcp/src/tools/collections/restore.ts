import { ErrorCode } from '@rblocks/core/errors'
import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult, ToolError } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'
import type { CollectionTarget } from './field-writes.js'

import { collectionCall } from './failures.js'
import { checkItemWrites } from './field-writes.js'
import { rawItem, readItemState } from './item-state.js'
import { RestoreCollectionItemMutation } from './operations.js'
import { collectionNameInput, ItemSchema } from './schemas.js'
import {
  DATA_INPUT,
  ID_INPUT,
  notATree,
  REVISION_INPUT,
  targetOf,
  writeNote,
} from './writes.js'

const DESCRIPTION = [
  'Bring an item back from the trash with the items deleted along with it.',
  '`data` replaces its stored data, e.g. when another item took one of its',
  'unique values meanwhile. In a tree whose parent of the item is gone, pass',
  '`parent`.',
].join(' ')

function restoreInput(name: z.ZodType<string>) {
  return z.object({
    collection: name,
    id: ID_INPUT.describe(
      'An item id from find_collection_items with `deleted`.',
    ),
    revision: REVISION_INPUT,
    data: DATA_INPUT.optional().describe(
      'The whole item data, as create_collection_items takes it.',
    ),
    parent: z
      .string()
      .nullable()
      .optional()
      .describe(
        'Trees only: the item to restore below, or null for the top level.',
      ),
  })
}

type RestoreInput = z.infer<ReturnType<typeof restoreInput>>

const OutputSchema = z.object({ item: ItemSchema, note: z.string() })

const FIXES = {
  [ErrorCode.CollectionValueTaken]:
    'Pass `data` with other values for the taken fields.',
}

async function checkedData(
  ctx: CollectionToolsContext,
  target: CollectionTarget,
  data: Record<string, unknown> | undefined,
) {
  if (data === undefined) return null
  await checkItemWrites(ctx, target, [data], { whole: true })
  return target.schema.fields.parse(data)
}

function placeVariables(
  target: CollectionTarget,
  parent: string | null | undefined,
) {
  if (parent === undefined) return {}
  if (target.descriptor.parentField === undefined) {
    throw new ToolError(notATree(target.descriptor))
  }
  return parent === null ? { toRoot: true } : { parentId: parent }
}

async function restoreItem(ctx: CollectionToolsContext, input: RestoreInput) {
  const target = targetOf(ctx, input.collection)
  const place = placeVariables(target, input.parent)
  const [state, data] = await Promise.all([
    readItemState(ctx.gql, input.collection, input.id),
    checkedData(ctx, target, input.data),
  ])
  if (!state.deletedAt) {
    throw new ToolError(`Item ${input.id} is not in the trash.`)
  }
  const restored = await collectionCall(
    () =>
      ctx.gql(RestoreCollectionItemMutation, {
        id: input.id,
        revision: input.revision ?? state.revision,
        data,
        ...place,
      }),
    { fixes: FIXES },
  )
  const result = restored.restoreCollectionItem?.result
  return jsonResult({
    item: rawItem(result ?? state),
    note: writeNote(target.descriptor),
  })
}

export function registerRestoreCollectionItemTool(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  const name = collectionNameInput(ctx.collections)
  if (!name) return
  server.registerTool(
    'restore_collection_item',
    {
      title: 'Restore a collection item',
      description: DESCRIPTION,
      inputSchema: restoreInput(name),
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (input) => restoreItem(ctx, input),
  )
}
