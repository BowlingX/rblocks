import type { ToolServer } from '#tools/guard.js'

import type { CollectionToolsContext } from './context.js'

import { registerCreateCollectionItemsTool } from './create.js'
import { registerDeleteCollectionItemTool } from './delete.js'
import {
  registerDescribeCollectionsTool,
  registerListCollectionsTool,
} from './describe.js'
import { registerFindCollectionItemsTool } from './find.js'
import { registerGetCollectionItemTool } from './get.js'
import { registerMoveCollectionItemTool } from './move.js'
import { registerPatchCollectionItemTool } from './patch.js'
import { registerQueueTool } from './queue.js'
import { registerRestoreCollectionItemTool } from './restore.js'

/** The collection tools; none without collections. */
export function registerCollectionTools(
  server: ToolServer,
  ctx: CollectionToolsContext,
) {
  registerListCollectionsTool(server, ctx.gql, ctx.collections)
  registerDescribeCollectionsTool(server, ctx.collections)
  registerFindCollectionItemsTool(server, ctx)
  registerGetCollectionItemTool(server, ctx)
  registerCreateCollectionItemsTool(server, ctx)
  registerPatchCollectionItemTool(server, ctx)
  registerDeleteCollectionItemTool(server, ctx)
  registerRestoreCollectionItemTool(server, ctx)
  registerMoveCollectionItemTool(server, ctx)
  registerQueueTool(server, ctx, 'publish_collection_item')
  registerQueueTool(server, ctx, 'unpublish_collection_item')
}
