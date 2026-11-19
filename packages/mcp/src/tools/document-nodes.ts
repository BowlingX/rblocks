import * as z from 'zod'

import type { ContentReadDeps } from './content-read.js'
import type { ToolServer } from './guard.js'

import {
  LiveNodesSchema,
  NodeIdsSchema,
  nodesDescription,
  readLiveNodes,
} from './live-document.js'
import { jsonResult } from './result.js'
import { resolveVariantTarget, variantTargetShape } from './variants/resolve.js'

const DESCRIPTION = nodesDescription('a document', 'get_document')

const InputSchema = z.strictObject({
  ...variantTargetShape('read'),
  nodes: NodeIdsSchema,
})

const OutputSchema = z.object({
  rowId: z.string(),
  variantId: z.string(),
  ...LiveNodesSchema.shape,
})

export function registerGetDocumentNodesTool(
  server: ToolServer,
  deps: ContentReadDeps,
) {
  server.registerTool(
    'get_document_nodes',
    {
      title: 'Get document nodes',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      const target = await resolveVariantTarget(deps.gql, args)
      const read = await deps.readLive(target, (doc) =>
        readLiveNodes(doc, args.nodes),
      )
      return jsonResult({
        rowId: args.rowId,
        variantId: target.variantId,
        ...read,
      })
    },
  )
}
