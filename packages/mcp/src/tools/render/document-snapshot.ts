import type { StaticDocument } from '@rblocks/core/cms/static'

import type { GraphQLClient } from '#graphql/client.js'
import type { TreeKind } from '#tools/tree-kind.js'

import { RenderSnapshotQuery } from '#graphql/operations.js'
import { findStaticNode, staticContentOf } from '#tools/static-content.js'
import { ToolError } from '#tools/tool-error.js'

import type { DocumentSnapshotArgs, RenderSource } from './target.js'

export const NOTHING_PUBLISHED =
  'Nothing is published for this document, or this token cannot read published content.'

export interface DocumentRenderTarget {
  tree: TreeKind
  documentId: string
  variantId: string
  source: RenderSource
  at: string | null
  nodeId?: string
}

/** Templates never publish themselves, so their live form is the draft with published symbols. */
export function documentSnapshotArgs(
  target: DocumentRenderTarget,
): DocumentSnapshotArgs {
  const base = {
    kind: 'document' as const,
    documentId: target.documentId,
    nodeId: target.nodeId,
  }
  if (target.source === 'draft') {
    return { ...base, variantId: target.variantId, at: null }
  }
  if (target.tree === 'template') {
    return {
      ...base,
      variantId: target.variantId,
      at: null,
      publishedSymbols: true,
    }
  }
  return { ...base, variantId: null, at: target.at }
}

function snapshotVariables(args: DocumentSnapshotArgs) {
  return {
    documentId: args.documentId,
    variantId: args.variantId,
    at: args.at,
    publishedSymbols: args.publishedSymbols ?? null,
  }
}

function subtreeOf(document: StaticDocument, nodeId: string): StaticDocument {
  const node = findStaticNode(document.root, nodeId)
  if (!node) throw new ToolError(`No node "${nodeId}" in this document.`)
  return { root: [node] }
}

export async function readDocumentSnapshot(
  gql: GraphQLClient,
  args: DocumentSnapshotArgs,
): Promise<StaticDocument> {
  const data = await gql(RenderSnapshotQuery, snapshotVariables(args))
  const document = staticContentOf(data.document?.resolvedDocument)
  if (!document) throw new ToolError(NOTHING_PUBLISHED)
  return args.nodeId ? subtreeOf(document, args.nodeId) : document
}
