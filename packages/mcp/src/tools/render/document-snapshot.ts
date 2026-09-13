import type { StaticDocument } from '@rblocks/core/cms/static'

import { NODE_TYPE_SLOT } from '@rblocks/core/cms'
import { resolvePreview } from '@rblocks/core/internal/app/routes/preview/preview-resolution.js'

import type { GraphQLClient } from '#graphql/client.js'
import type { TreeKind } from '#tools/tree-kind.js'

import { RenderSnapshotQuery } from '#graphql/operations.js'
import { findStaticNode, staticContentOf } from '#tools/static-content.js'
import { ToolError, ToolErrorCode } from '#tools/tool-error.js'

import type {
  DocumentSnapshotArgs,
  RenderSource,
  SnapshotResult,
} from './target.js'

export const NOTHING_PUBLISHED =
  'Nothing is published for this document, or this token cannot read published content.'

export const DOCUMENT_UNREADABLE =
  'This document could not be read; it may have been deleted, or this token cannot read it.'

interface DocumentRenderTarget {
  tree: TreeKind
  documentId: string
  variantId: string
  source: RenderSource
  at: string | null
  nodeId?: string
}

/** The same resolution the editor's preview uses, with the model's `published` spelled `live`. */
export function documentSnapshotArgs(
  target: DocumentRenderTarget,
): DocumentSnapshotArgs {
  const { renderVariantId, publishedSymbols } = resolvePreview({
    source: target.source === 'published' ? 'live' : 'draft',
    at: target.at,
    template: target.tree === 'template',
    selectedVariantId: target.variantId,
    defaultVariantId: target.variantId,
    activeAtDateId: null,
    defaultVariantLoading: false,
  })
  return {
    kind: 'document',
    documentId: target.documentId,
    variantId: renderVariantId,
    at: target.at,
    publishedSymbols,
    nodeId: target.nodeId,
  }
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
  if (!node) {
    throw new ToolError(
      `No node "${nodeId}" in this document.`,
      ToolErrorCode.NodeMissing,
    )
  }
  return { root: node.type === NODE_TYPE_SLOT ? node.children : [node] }
}

export async function readDocumentSnapshot(
  gql: GraphQLClient,
  args: DocumentSnapshotArgs,
): Promise<SnapshotResult> {
  const data = await gql(RenderSnapshotQuery, snapshotVariables(args))
  const document = staticContentOf(data.document?.resolvedDocument)
  if (!document) {
    throw args.variantId === null
      ? new ToolError(NOTHING_PUBLISHED, ToolErrorCode.NothingPublished)
      : new ToolError(DOCUMENT_UNREADABLE, ToolErrorCode.DocumentUnreadable)
  }
  return {
    document: args.nodeId ? subtreeOf(document, args.nodeId) : document,
    deleted: data.document?.deletedAt != null,
  }
}
