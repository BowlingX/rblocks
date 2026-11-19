import type { GraphQLClient } from '#graphql/client.js'
import type { DocumentRow } from '#tools/resolve-row.js'

import { variantIdOf } from '#tools/variants/resolve.js'

import type { RenderDocumentTarget, RenderOrigin } from './target.js'

import { documentSnapshotArgs } from './document-snapshot.js'
import { editorPreviewUrl } from './preview-link.js'

export interface RenderDocumentDeps {
  gql: GraphQLClient
  editorUrl: string
}

export function buildRenderTarget(
  deps: RenderDocumentDeps,
  origin: RenderOrigin,
  row: DocumentRow,
): RenderDocumentTarget {
  const snapshot = documentSnapshotArgs({
    tree: origin.tree,
    documentId: row.documentId,
    variantId: variantIdOf(row, origin.variant),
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
