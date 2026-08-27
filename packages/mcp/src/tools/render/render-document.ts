import { z } from 'zod'

import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import {
  type ResolvedTreeRow,
  resolveTreeRow,
  type RowTarget,
  targetOf,
  unknownRowText,
} from '#tools/resolve-row.js'
import { errorResult, jsonResult } from '#tools/result.js'
import { ToolError } from '#tools/tool-error.js'
import { type TreeKind, TreeKindSchema } from '#tools/tree-kind.js'
import { selectVariant, variantsOf } from '#tools/variants/resolve.js'

import { documentSnapshotArgs } from './document-snapshot.js'
import { editorPreviewUrl } from './preview-link.js'
import {
  type RenderSource,
  type RenderTarget,
  RenderSourceSchema,
  RenderTargetSchema,
} from './target.js'
import { uiToolMeta } from './ui-meta.js'

const DESCRIPTION = [
  'Show a rendered preview of a page, symbol or template in hosts that',
  'support MCP Apps; other hosts get a link to the editor preview instead.',
  '`source: "draft"` (default) renders the live draft of `variant`, the one',
  'the editor opens when omitted; `"published"` renders what visitors see,',
  'optionally `at` an ISO date to simulate a scheduled variant. `nodeId` from',
  'get_document narrows the preview to that node. Nothing is modified.',
].join(' ')

const InputSchema = z.object({
  rowId: z.string().describe('Tree row id, as returned by find_documents.'),
  kind: TreeKindSchema.optional(),
  variant: z
    .string()
    .optional()
    .describe(
      'Variant id to render, from the `variants` get_document reports. Omit for the variant the editor opens.',
    ),
  source: RenderSourceSchema.optional().describe(
    'Defaults to draft. Templates never publish; `published` shows their draft with published symbols.',
  ),
  at: z.iso
    .datetime()
    .optional()
    .describe('ISO date to simulate; `published` only.'),
  nodeId: z
    .string()
    .optional()
    .describe('Node id from get_document; renders only that subtree.'),
})

type RenderDocumentInput = z.infer<typeof InputSchema>

export interface RenderDocumentDeps {
  gql: GraphQLClient
  editorUrl: string
}

function previewText(target: RenderTarget) {
  return `Preview of "${target.name}" (${target.source}) is shown in the app view. Without one, open ${target.editorUrl}.`
}

interface RenderRow extends RowTarget {
  node: ResolvedTreeRow
}

function folderRowText(rowId: string) {
  return `Row "${rowId}" is a folder and holds no document to render; manage_tree lists the documents below it.`
}

/** A folder row exists but carries no document, which deserves a different answer than a missing row. */
async function renderRow(
  gql: GraphQLClient,
  rowId: string,
  tree: TreeKind,
): Promise<RenderRow> {
  const node = await resolveTreeRow(gql, rowId, tree)
  if (!node) throw new ToolError(unknownRowText(tree, rowId))
  const target = targetOf(node)
  if (!target) throw new ToolError(folderRowText(rowId))
  return { node, ...target }
}

interface RenderRequest extends RenderDocumentInput {
  tree: TreeKind
  source: RenderSource
}

function renderTargetOf(
  deps: RenderDocumentDeps,
  request: RenderRequest,
  row: RenderRow,
): RenderTarget {
  const snapshot = documentSnapshotArgs({
    tree: request.tree,
    documentId: row.documentId,
    variantId: selectVariant(
      variantsOf(row.node),
      request.variant,
      row.variantId,
    ),
    source: request.source,
    at: request.at ?? null,
    nodeId: request.nodeId,
  })
  return {
    kind: request.nodeId ? 'node' : 'document',
    name: row.node.name,
    source: request.source,
    editorUrl: editorPreviewUrl(
      deps.editorUrl,
      request.tree,
      request.rowId,
      snapshot,
    ),
    snapshot,
  }
}

async function renderDocument(
  deps: RenderDocumentDeps,
  args: RenderDocumentInput,
) {
  const tree = args.kind ?? 'page'
  const source = args.source ?? 'draft'
  if (args.at && source === 'draft') {
    return errorResult('`at` applies to `source: "published"` only.')
  }
  const row = await renderRow(deps.gql, args.rowId, tree)
  const target = renderTargetOf(deps, { ...args, tree, source }, row)
  return jsonResult(target, previewText(target))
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
      inputSchema: InputSchema,
      outputSchema: RenderTargetSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: uiToolMeta(['model', 'app']),
    },
    (args) => renderDocument(deps, args),
  )
}
