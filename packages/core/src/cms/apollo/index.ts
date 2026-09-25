import type { StoreObject } from '@apollo/client'

import { InMemoryCache, isReference } from '@apollo/client'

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

/**
 * One entity per asset row whatever the subtype, so a reference carrying only
 * an id can read it. A key function's return value is the cache id verbatim.
 */
export function assetCacheId(rowId: string) {
  return `Asset:${rowId}`
}

const assetKeyFields = {
  keyFields: (object: Readonly<StoreObject>) =>
    assetCacheId(object['rowId'] as string),
}

interface NodesConnection {
  nodes?: unknown[]
}

const CURSOR_ARGS = new Set(['first', 'after', 'last', 'before'])

/** Pages of a cursor connection merge per filter set; every argument but the cursor ones keys the cache. */
const cursorConnection = {
  keyArgs: (args: Record<string, unknown> | null) =>
    JSON.stringify(
      Object.entries(args ?? {})
        .filter(([name]) => !CURSOR_ARGS.has(name))
        .toSorted(([a], [b]) => a.localeCompare(b)),
    ),
  merge: mergeNodesConnection,
}

const nodeKey = (node: unknown) => (isReference(node) ? node.__ref : node)

/** Appends a next page, skipping rows already listed: offset cursors shift when the list changes between pages. */
function mergeNodesConnection(
  existing: NodesConnection | undefined,
  incoming: NodesConnection,
  { args }: { args: Record<string, unknown> | null },
) {
  if (!existing || !args?.['after']) return incoming
  const listed = new Set(existing.nodes?.map(nodeKey))
  return {
    ...incoming,
    nodes: [
      ...(existing.nodes ?? []),
      ...(incoming.nodes ?? []).filter((node) => !listed.has(nodeKey(node))),
    ],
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
        'AuditAdminDetail',
        'AuditVariantDetail',
      ],
      PublishOperation: [...PUBLISH_OP_VARIANTS],
      AuditEvent: [
        'AuditPageEvent',
        'AuditSymbolEvent',
        'AuditVariantEvent',
        'AuditTemplateEvent',
        'AuditAssetEvent',
        'AuditPublishEvent',
        'AuditUserEvent',
        'AuditOauthClientEvent',
        'AuditIdentityProviderEvent',
        'AuditAuthSettingsEvent',
      ],
      Asset: ['ImageAsset', 'VideoAsset', 'FileAsset'],
      AssetTree: ['AssetFolder', 'AssetNode'],
      DocumentVariantRef: [
        'AssetReference',
        'SymbolReference',
        'DocumentLinkReference',
      ],
    },
    typePolicies: {
      ImageAsset: assetKeyFields,
      VideoAsset: assetKeyFields,
      FileAsset: assetKeyFields,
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
      Publish: {
        ...publishTypePolicy,
        fields: {
          ...publishTypePolicy.fields,
          publishOperations: cursorConnection,
        },
      },
      Query: {
        fields: {
          orphanedDocuments: cursorConnection,
          assetFolderNodes: cursorConnection,
          assetSearchNodes: cursorConnection,
          searchManagedUsers: cursorConnection,
          auditEvents: cursorConnection,
          treeNodeUsages: cursorConnection,
        },
      },
      ...Object.fromEntries(
        PUBLISH_OP_VARIANTS.map((t) => [t, { keyFields: ['rowId'] }]),
      ),
    },
  })
}
