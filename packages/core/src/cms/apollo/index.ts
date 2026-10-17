import type { StoreObject } from '@apollo/client'

import { InMemoryCache, isReference } from '@apollo/client'
import { omit } from 'es-toolkit'

import { publishTypePolicy } from '#cms/publish/publish-cache-policy.js'
import { canonicalJson } from '#utils/canonical-json'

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

const CURSOR_ARGS = ['first', 'after', 'last', 'before']

/** Every top-level argument but the cursor ones keys the cache; a filter may use the same names. */
const keyArgsWithout =
  (cursorArgs: readonly string[]) => (args: Record<string, unknown> | null) =>
    canonicalJson(omit(args ?? {}, cursorArgs))

/** Pages of a cursor connection merge per filter set. */
const cursorConnection = {
  keyArgs: keyArgsWithout(CURSOR_ARGS),
  merge: mergeNodesConnection,
}

const nodeKey = (node: unknown) => (isReference(node) ? node.__ref : node)

function appendUnlisted(existing: readonly unknown[], incoming: unknown[]) {
  const listed = new Set(existing.map((node) => nodeKey(node)))
  return [...existing, ...incoming.filter((node) => !listed.has(nodeKey(node)))]
}

/** Appends a next page, skipping rows already listed: offset cursors shift when the list changes between pages. */
function mergeNodesConnection(
  existing: NodesConnection | undefined,
  incoming: NodesConnection,
  { args }: { args: Record<string, unknown> | null },
) {
  if (!existing || !args?.['after']) return incoming
  return {
    ...incoming,
    nodes: appendUnlisted(existing.nodes ?? [], incoming.nodes ?? []),
  }
}

const LIST_CURSOR_ARGS = ['pFirst', 'pAfter']

const keysetList = {
  keyArgs: keyArgsWithout(LIST_CURSOR_ARGS),
  merge: (
    existing: readonly unknown[] | undefined,
    incoming: unknown[],
    { args }: { args: Record<string, unknown> | null },
  ) =>
    existing && args?.['pAfter']
      ? appendUnlisted(existing, incoming)
      : incoming,
}

const POSSIBLE_TYPES = {
  DocumentTree: ['DocumentFolder', 'PageNode'],
  SymbolTree: ['SymbolFolder', 'Symbol'],
  TemplateTree: ['TemplateFolder', 'Template'],
  AuditLog: [
    'AuditPublishDetail',
    'AuditTemplateDetail',
    'AuditAssetDetail',
    'AuditAdminDetail',
    'AuditVariantDetail',
    'AuditCollectionItemDetail',
  ],
  PublishOperation: [...PUBLISH_OP_VARIANTS],
  AuditEvent: [
    'AuditPageEvent',
    'AuditSymbolEvent',
    'AuditCollectionItemEvent',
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
  ContentRef: [
    'AssetReference',
    'SymbolReference',
    'DocumentLinkReference',
    'ItemReference',
  ],
}

const ROW_ID_TYPES = [
  ...POSSIBLE_TYPES.DocumentTree,
  ...POSSIBLE_TYPES.SymbolTree,
  ...POSSIBLE_TYPES.TemplateTree,
  ...POSSIBLE_TYPES.AssetTree,
  ...POSSIBLE_TYPES.ContentRef,
  ...PUBLISH_OP_VARIANTS,
  'DocumentPublishHistory',
  'CollectionItemHistory',
  'Collection',
  ...POSSIBLE_TYPES.AuditLog,
]

/**
 * The canonical Apollo cache for the CMS GraphQL schema: interface/union
 * `possibleTypes`, `rowId`-keyed identity for tree and asset types, publish
 * cache policy, and cursor-merge policies for the paginated connections. Use
 * it for any client that talks to the CMS API — including mocked ones — so
 * cache normalization matches the real editor.
 */
export function createCmsCache() {
  return new InMemoryCache({
    possibleTypes: POSSIBLE_TYPES,
    typePolicies: {
      ...Object.fromEntries(
        ROW_ID_TYPES.map((type) => [type, { keyFields: ['rowId'] }]),
      ),
      ...Object.fromEntries(
        POSSIBLE_TYPES.Asset.map((type) => [type, assetKeyFields]),
      ),
      Document: {
        keyFields: ['rowId'],
        fields: {
          documentPublishHistories: {
            keyArgs: ['orderBy', 'condition'],
            merge: mergeNodesConnection,
          },
        },
      },
      CollectionItem: {
        keyFields: ['rowId'],
        fields: { histories: cursorConnection },
      },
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
          collectionItemUsages: cursorConnection,
          deletedCollectionItems: cursorConnection,
          collectionItemsList: keysetList,
        },
      },
    },
  })
}
