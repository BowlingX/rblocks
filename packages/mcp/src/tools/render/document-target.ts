import type { GraphQLClient } from '#graphql/client.js'

import {
  folderRowText,
  type ResolvedTreeRow,
  resolveTreeRow,
  type RowTarget,
  targetOf,
  unknownRowText,
} from '#tools/resolve-row.js'
import { ToolError, ToolErrorCode } from '#tools/tool-error.js'
import { type TreeKind } from '#tools/tree-kind.js'
import { selectVariant, variantsOf } from '#tools/variants/resolve.js'

import type { RenderDocumentTarget, RenderOrigin } from './target.js'

import { documentSnapshotArgs } from './document-snapshot.js'
import { editorPreviewUrl } from './preview-link.js'

export interface RenderDocumentDeps {
  gql: GraphQLClient
  editorUrl: string
}

export interface RenderRow extends RowTarget {
  node: ResolvedTreeRow
}

/** Separates a folder row from a missing one; the two deserve different answers. */
export async function lookupRenderRow(
  gql: GraphQLClient,
  rowId: string,
  tree: TreeKind,
) {
  const node = await resolveTreeRow(gql, rowId, tree)
  const target = targetOf(node)
  return {
    found: node != null,
    row: node && target ? { node, ...target } : null,
  }
}

export async function renderRow(
  gql: GraphQLClient,
  rowId: string,
  tree: TreeKind,
): Promise<RenderRow> {
  const { found, row } = await lookupRenderRow(gql, rowId, tree)
  if (!found) {
    throw new ToolError(unknownRowText(tree, rowId), ToolErrorCode.RowMissing)
  }
  if (!row) throw new ToolError(folderRowText(rowId), ToolErrorCode.RowIsFolder)
  return row
}

export function buildRenderTarget(
  deps: RenderDocumentDeps,
  origin: RenderOrigin,
  row: RenderRow,
): RenderDocumentTarget {
  const snapshot = documentSnapshotArgs({
    tree: origin.tree,
    documentId: row.documentId,
    variantId: selectVariant(
      variantsOf(row.node),
      origin.variant,
      row.variantId,
    ),
    source: origin.source,
    at: origin.at,
    nodeId: origin.nodeId,
  })
  return {
    kind: origin.nodeId ? 'node' : 'document',
    name: row.node.name,
    editorUrl: editorPreviewUrl(
      deps.editorUrl,
      origin.tree,
      origin.rowId,
      origin.source,
      snapshot,
    ),
    snapshot,
    origin,
  }
}
