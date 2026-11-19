import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { resolveDocumentRow } from '#tools/resolve-row.js'
import { jsonResult, ToolError } from '#tools/result.js'
import { variantTargetShape } from '#tools/variants/resolve.js'

import type { RenderDocumentTarget, RenderOrigin } from './target.js'

import {
  type RenderDocumentDeps,
  buildRenderTarget,
} from './document-target.js'
import { DocumentTargetSchema, RenderSourceSchema } from './target.js'
import { uiToolMeta } from './ui-meta.js'

const DESCRIPTION = [
  'Show a rendered preview of a page, symbol or template in hosts that',
  'support MCP Apps; other hosts get a link to the editor preview instead.',
  '`source: "draft"` (default) renders the live draft of `variant`, the one',
  'the editor opens when omitted; `"published"` renders what visitors see,',
  'optionally `at` an ISO date to simulate a scheduled variant. `nodeId` from',
  'get_document narrows the preview to that node. Nothing is modified.',
].join(' ')

export const RenderDocumentInputSchema = z.strictObject({
  ...variantTargetShape('render'),
  source: RenderSourceSchema.optional().describe(
    'Defaults to draft. Templates never publish; `published` shows their draft with published symbols.',
  ),
  at: z.iso
    .datetime({ offset: true })
    .optional()
    .describe('ISO date to simulate; `published` only.'),
  nodeId: z
    .string()
    .optional()
    .describe('Node or slot id from get_document; renders only that subtree.'),
})

type RenderDocumentInput = z.infer<typeof RenderDocumentInputSchema>

function previewText(target: RenderDocumentTarget) {
  return `Preview of "${target.name}" (${target.origin.source}) is shown in the app view. Without one, open ${target.editorUrl}.`
}

function originOf(args: RenderDocumentInput): RenderOrigin {
  return {
    rowId: args.rowId,
    tree: args.kind ?? 'page',
    variant: args.variant,
    source: args.source ?? 'draft',
    at: args.at ?? null,
    nodeId: args.nodeId,
  }
}

export async function documentTarget(
  deps: RenderDocumentDeps,
  args: RenderDocumentInput,
) {
  const origin = originOf(args)
  if (args.at && origin.source === 'draft') {
    throw new ToolError('`at` applies to `source: "published"` only.')
  }
  const row = await resolveDocumentRow(deps.gql, origin.rowId, origin.tree)
  return buildRenderTarget(deps, origin, row)
}

export function registerRenderDocumentTool(
  server: ToolServer,
  deps: RenderDocumentDeps,
) {
  server.registerTool(
    'render_document',
    {
      title: 'Render document',
      description: DESCRIPTION,
      inputSchema: RenderDocumentInputSchema,
      outputSchema: DocumentTargetSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: uiToolMeta(['model', 'app']),
    },
    async (args) => {
      const target = await documentTarget(deps, args)
      return jsonResult(target, previewText(target))
    },
  )
}
