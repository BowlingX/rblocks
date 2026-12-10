import type { ToolServer } from '#tools/guard.js'

import type { CollectionToolsContext } from './context.js'

import { createCollectionItems } from './create.js'
import { deleteCollectionItem } from './delete.js'
import {
  registerDescribeCollectionsTool,
  registerListCollectionsTool,
} from './describe.js'
import { findCollectionItems } from './find.js'
import { getCollectionItem } from './get.js'
import { registerItemTool } from './item-tool.js'
import { moveCollectionItem } from './move.js'
import { patchCollectionItem } from './patch.js'
import { purgeCollectionItems } from './purge.js'
import { publishCollectionItem, unpublishCollectionItem } from './queue.js'
import { restoreCollectionItem } from './restore.js'

/** The collection tools. */
export function registerCollectionTools(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  registerListCollectionsTool(server, ctx.gql, ctx.collections)
  registerDescribeCollectionsTool(server, ctx.collections)
  registerItemTool(server, ctx, findCollectionItems)
  registerItemTool(server, ctx, getCollectionItem)
  registerItemTool(server, ctx, createCollectionItems)
  registerItemTool(server, ctx, patchCollectionItem)
  registerItemTool(server, ctx, deleteCollectionItem)
  registerItemTool(server, ctx, restoreCollectionItem)
  registerItemTool(server, ctx, purgeCollectionItems)
  registerItemTool(server, ctx, moveCollectionItem)
  registerItemTool(server, ctx, publishCollectionItem)
  registerItemTool(server, ctx, unpublishCollectionItem)
}
