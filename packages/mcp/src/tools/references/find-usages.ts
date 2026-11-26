import * as z from 'zod'

import type {
  McpUsageFragment,
  McpUsageLocationFragment,
} from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { ItemUsagesQuery, NodeUsagesQuery } from '#graphql/operations.js'
import { PAGE_INPUT, pageArgs, pageOf } from '#tools/paging.js'
import { jsonResult, ToolError } from '#tools/result.js'
import { TreeKindSchema, treeKindOf } from '#tools/tree-kind.js'
import { VariantSummarySchema } from '#tools/variants/resolve.js'

const DESCRIPTION = [
  'Find what references an asset, page, symbol, template or collection item: where an',
  'asset is placed, which documents or collection items link to a page or an item,',
  'which embed a symbol. Pass the `nodeRowId` from find_assets or find_documents, or',
  'an `itemId` from find_collection_items; a folder or a tree item covers everything',
  'below it. Lists every reference, one per referencing variant and target,',
  'with `inDraft`/`inPublished` telling whether',
  'the draft or the live content holds it; a collection item source is in',
  '`referencedByItem` instead of `referencedBy`. References between documents inside',
  'the same subtree are left out. Empty for an unknown or unused node.',
].join(' ')

const InputSchema = z.strictObject({
  nodeRowId: z
    .string()
    .uuid()
    .optional()
    .describe(
      'Tree row id of the asset entry, page, symbol, template or folder.',
    ),
  itemId: z
    .string()
    .uuid()
    .optional()
    .describe('A collection item id, in place of `nodeRowId`.'),
  ...PAGE_INPUT,
})

export type FindUsagesInput = z.infer<typeof InputSchema>

const LocationSchema = z.object({
  treeKind: TreeKindSchema,
  nodeRowId: z.string(),
  name: z.string(),
  slugPath: z.string().nullable(),
})

const UsageSchema = z.object({
  kind: z.enum(['asset', 'link', 'symbol', 'item']),
  inDraft: z.boolean(),
  inPublished: z.boolean(),
  referencedBy: LocationSchema.nullable(),
  referencedByItem: z
    .object({ collection: z.string(), itemId: z.string() })
    .nullable(),
  variant: VariantSummarySchema.pick({
    variantId: true,
    displayName: true,
    status: true,
  }).nullable(),
  target: z.object({
    assetId: z.string().nullable(),
    location: LocationSchema.nullable(),
    item: z.object({ collection: z.string(), itemId: z.string() }).nullable(),
    name: z.string().nullable(),
  }),
})

const OutputSchema = z.object({
  results: z.array(UsageSchema),
  total: z.number().int(),
  nextCursor: z.string().nullable(),
})

function locationOf(document: McpUsageLocationFragment | null | undefined) {
  const location = document?.location
  if (!location || location.tree === 'asset') return null
  return {
    treeKind: treeKindOf(location.tree),
    nodeRowId: location.nodeRowId,
    name: location.name,
    slugPath: location.slugPath ?? null,
  }
}

type UsageOf<Typename> = Extract<McpUsageFragment, { __typename?: Typename }>

const NO_TARGET = { assetId: null, location: null, item: null, name: null }

function assetTarget({ assetId, asset }: UsageOf<'AssetReference'>) {
  const name = asset?.assetTrees.nodes[0]?.name ?? asset?.originalFilename
  return { ...NO_TARGET, assetId: assetId ?? null, name: name ?? null }
}

function itemTarget({ itemId, item }: UsageOf<'ItemReference'>) {
  const collection = item?.collection?.name
  return {
    ...NO_TARGET,
    item: collection && itemId ? { collection, itemId } : null,
    name: item?.draftTitle ?? null,
  }
}

function targetOf(node: McpUsageFragment) {
  if ('assetId' in node) return assetTarget(node)
  if ('itemId' in node) return itemTarget(node)
  const location = 'document' in node ? locationOf(node.document) : null
  return { ...NO_TARGET, location, name: location?.name ?? null }
}

function usageOf(node: McpUsageFragment) {
  const { variant, sourceItem } = node
  return {
    kind: node.kind,
    inDraft: node.inDraft,
    inPublished: node.inPublished,
    referencedBy: locationOf(variant?.document),
    referencedByItem: sourceItem?.collection
      ? { collection: sourceItem.collection.name, itemId: sourceItem.rowId }
      : null,
    variant: variant
      ? {
          variantId: variant.rowId,
          displayName: variant.displayName,
          status: variant.status,
        }
      : null,
    target: targetOf(node),
  }
}

async function usagePage(gql: GraphQLClient, args: FindUsagesInput) {
  if (args.itemId && !args.nodeRowId) {
    const data = await gql(ItemUsagesQuery, {
      itemIds: [args.itemId],
      ...pageArgs(args),
    })
    return pageOf(data.collectionItemUsages, usageOf)
  }
  if (args.nodeRowId && !args.itemId) {
    const data = await gql(NodeUsagesQuery, {
      nodeIds: [args.nodeRowId],
      ...pageArgs(args),
    })
    return pageOf(data.treeNodeUsages, usageOf)
  }
  throw new ToolError('Pass either `nodeRowId` or `itemId`.')
}

export function registerFindUsagesTool(server: ToolServer, gql: GraphQLClient) {
  server.registerTool(
    'find_usages',
    {
      title: 'Find usages',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      const page = await usagePage(gql, args)
      return jsonResult({
        results: page.items,
        total: page.totalCount,
        nextCursor: page.nextCursor,
      })
    },
  )
}
