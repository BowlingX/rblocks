import { InMemoryCache } from '@apollo/client'

import { publishTypePolicy } from '#cms/publish/publish-cache-policy.js'

const PUBLISH_OP_VARIANTS = [
  'PublishOperationAdd',
  'PublishOperationMove',
  'PublishOperationRenameSlug',
  'PublishOperationUpdateMetadata',
  'PublishOperationDelete',
  'PublishOperationPublishContent',
  'PublishOperationUnpublish',
] as const

interface NodesConnection {
  nodes?: unknown[]
}

function mergeNodesConnection(
  existing: NodesConnection | undefined,
  incoming: NodesConnection,
  { args }: { args: Record<string, unknown> | null },
) {
  if (!existing || !args?.['after']) return incoming
  return {
    ...incoming,
    nodes: [...(existing.nodes ?? []), ...(incoming.nodes ?? [])],
  }
}

/**
 * The canonical Apollo cache for the CMS GraphQL schema: interface/union
 * `possibleTypes`, `rowId`-keyed identity for tree and asset types, publish
 * cache policy, and cursor-merge policies for the paginated connections. Use
 * it for any client that talks to the CMS API — including mocked ones — so
 * cache normalization matches the real editor.
 */
export function createCmsCache() {
  return new InMemoryCache({
    possibleTypes: {
      DocumentTree: ['DocumentFolder', 'PageNode'],
      SymbolTree: ['SymbolFolder', 'Symbol'],
      TemplateTree: ['TemplateFolder', 'Template'],
      AuditLog: [
        'AuditPublishDetail',
        'AuditTemplateDetail',
        'AuditAssetDetail',
      ],
      PublishOperation: [...PUBLISH_OP_VARIANTS],
      Asset: ['ImageAsset', 'VideoAsset', 'FileAsset'],
      AssetTree: ['AssetFolder', 'AssetNode'],
    },
    typePolicies: {
      ImageAsset: { keyFields: ['rowId'] },
      VideoAsset: { keyFields: ['rowId'] },
      FileAsset: { keyFields: ['rowId'] },
      AssetFolder: { keyFields: ['rowId'] },
      AssetNode: { keyFields: ['rowId'] },
      DocumentFolder: { keyFields: ['rowId'] },
      PageNode: { keyFields: ['rowId'] },
      SymbolFolder: { keyFields: ['rowId'] },
      Symbol: { keyFields: ['rowId'] },
      TemplateFolder: { keyFields: ['rowId'] },
      Template: { keyFields: ['rowId'] },
      Document: {
        keyFields: ['rowId'],
        fields: {
          documentPublishHistories: {
            keyArgs: ['orderBy', 'condition'],
            merge: mergeNodesConnection,
          },
        },
      },
      DocumentPublishHistory: { keyFields: ['rowId'] },
      OrphanedDocument: { keyFields: ['nodeId'] },
      Publish: publishTypePolicy,
      Query: {
        fields: {
          orphanedDocuments: {
            keyArgs: ['pTrees'],
            merge: mergeNodesConnection,
          },
          assetFolderNodes: {
            keyArgs: ['pParentId', 'pSort', 'pDesc', 'pCategory'],
            merge: mergeNodesConnection,
          },
          assetSearchNodes: {
            keyArgs: ['pSearch', 'pSort', 'pDesc', 'pCategory'],
            merge: mergeNodesConnection,
          },
          searchManagedUsers: {
            keyArgs: ['pQuery', 'pRole', 'pStatus', 'pSort', 'pDesc'],
            merge: mergeNodesConnection,
          },
        },
      },
      ...Object.fromEntries(
        PUBLISH_OP_VARIANTS.map((t) => [t, { keyFields: ['rowId'] }]),
      ),
    },
  })
}
