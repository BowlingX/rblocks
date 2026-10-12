import * as z from 'zod'

import type {
  McpNodeUsagesQuery,
  McpUsageLocationFragment,
} from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { NodeUsagesQuery } from '#graphql/operations.js'
import { PAGE_INPUT, pageArgs, pageOf } from '#tools/paging.js'
import { jsonResult } from '#tools/result.js'
import { TreeKindSchema, treeKindOf } from '#tools/tree-kind.js'
import { VariantSummarySchema } from '#tools/variants/resolve.js'

const DESCRIPTION = [
  'Find what references an asset, page, symbol or template: where an asset is',
  'placed, which documents or collection items link to a page, which embed a symbol. Pass the',
  '`nodeRowId` from find_assets or find_documents; a folder covers everything',
  'inside it. Lists every reference, one per referencing variant and target,',
  'with `inDraft`/`inPublished` telling whether',
  'the draft or the live content holds it; a collection item source is in',
  '`referencedByItem` instead of `referencedBy`. References between documents inside',
  'the same subtree are left out. Empty for an unknown or unused node.',
].join(' ')

const InputSchema = z.object({
  nodeRowId: z
    .string()
    .uuid()
    .describe(
      'Tree row id of the asset entry, page, symbol, template or folder.',
    ),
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
    name: z.string().nullable(),
  }),
})

const OutputSchema = z.object({
  results: z.array(UsageSchema),
  total: z.number().int(),
  nextCursor: z.string().nullable(),
})

type UsageNode = NonNullable<
  NonNullable<McpNodeUsagesQuery['treeNodeUsages']>['nodes'][number]
>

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

function targetOf(node: UsageNode) {
  if ('assetId' in node) {
    return {
      assetId: node.assetId ?? null,
      location: null,
      name: node.asset?.originalFilename ?? null,
    }
  }
  const location = 'document' in node ? locationOf(node.document) : null
  return { assetId: null, location, name: location?.name ?? null }
}

function usageOf(node: UsageNode) {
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
      const data = await gql(NodeUsagesQuery, {
        nodeId: args.nodeRowId,
        ...pageArgs(args),
      })
      const page = pageOf(data.treeNodeUsages, usageOf)
      return jsonResult({
        results: page.items,
        total: page.totalCount,
        nextCursor: page.nextCursor,
      })
    },
  )
}
