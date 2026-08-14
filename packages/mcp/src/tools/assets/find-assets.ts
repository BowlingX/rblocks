import { z } from 'zod'

import type { McpBrowseAssetsQuery } from '../../gql/graphql.js'
import type { GraphQLClient } from '../../graphql/client.js'
import type { ToolServer } from '../guard.js'
import type { TreeResult } from './result-schemas.js'

import {
  BrowseAssetsQuery,
  SearchAssetsQuery,
} from '../../graphql/operations.js'
import { jsonResult } from '../result.js'
import { ToolError } from '../tool-error.js'
import { assetResults, folderResults } from './asset-results.js'
import {
  ASSET_CATEGORIES,
  AssetResultSchema,
  TreeResultSchema,
} from './result-schemas.js'

const FIND_ASSETS_DESCRIPTION = [
  'Find assets in the media library. Omitting `query` lists every asset in the',
  'library whatever folder holds it, and names the folders holding them under',
  '`folders`, so `folder` can narrow a follow-up listing to one of them and',
  'everything nested inside it. A `query` matches filename, alt text, tags and',
  'the names of the folders holding an asset, and always spans the whole tree.',
  'Asset props and richtext asset nodes reference an asset by id, never by URL',
  'or path, so use this to obtain the id before writing one: that id is',
  '`assetId`, not `nodeRowId`, which addresses the library entry holding it.',
  'Only assets in the `ready` state can be referenced; anything else is still',
  'being processed. Images and videos also report their intrinsic width and',
  'height, and images a thumbhash placeholder — a page reserves the right space',
  'with them before the image loads, so edit_document stores them alongside the',
  'id and there is no need to pass them. A reported `nextCursor` means more',
  'assets follow; pass it back to continue where the listing stopped, and',
  '`foldersTruncated` that the library holds more folders than were listed.',
  'Rows also carry the editable metadata — `altText`, `tags` and any',
  '`customMetadata` this project defines — which update_asset patches. This',
  'alt text belongs to the asset and applies everywhere. To word it',
  'differently in one place, set `alt` on that prop instead.',
].join(' ')

const CategorySchema = z
  .enum(ASSET_CATEGORIES)
  .describe('Restrict the result to one media category.')

const InputSchema = z.object({
  query: z
    .string()
    .optional()
    .describe('Search terms. Omit to list the library.'),
  folder: z
    .string()
    .optional()
    .describe(
      'Folder tree row id, as returned in `folders`. Lists that folder and everything nested inside it. Ignored while searching, which spans the whole tree.',
    ),
  category: CategorySchema.optional(),
  limit: z.number().int().min(1).max(100).optional(),
  cursor: z
    .string()
    .optional()
    .describe('`nextCursor` from an earlier call, to read the next page.'),
})

const OutputSchema = z.object({
  results: z.array(AssetResultSchema),
  total: z.number(),
  nextCursor: z.string().optional(),
  folders: z.array(TreeResultSchema).optional(),
  foldersTruncated: z.boolean().optional(),
})

const DEFAULT_LIMIT = 25

export type FindAssetsInput = z.infer<typeof InputSchema>

type AssetConnection = NonNullable<McpBrowseAssetsQuery['assetSubtreeNodes']>

function assetPage(connection: AssetConnection | null | undefined) {
  const pageInfo = connection?.pageInfo
  return {
    results: assetResults(connection?.nodes ?? []),
    total: connection?.totalCount ?? 0,
    ...(pageInfo?.hasNextPage && pageInfo.endCursor
      ? { nextCursor: pageInfo.endCursor }
      : {}),
  }
}

function variablesOf(args: FindAssetsInput) {
  return {
    category: args.category ? [args.category] : null,
    limit: args.limit ?? DEFAULT_LIMIT,
    cursor: args.cursor ?? null,
  }
}

/** The subtree carries the browsed folder itself, so its rows also prove it exists. */
function assertFolderExists(rows: TreeResult[], folder: string) {
  if (rows.some((row) => row.nodeRowId === folder)) return
  throw new ToolError(
    `No asset folder "${folder}". Call find_assets without a folder to list the library and read the folder ids it reports.`,
  )
}

/** Folder ids are discovered from the first page, so paging skips the tree. */
function folderPage(
  tree: McpBrowseAssetsQuery['assetFolderSubtree'],
  folder: string | undefined,
) {
  if (!tree) return {}
  const folders = folderResults(tree.nodes)
  if (folder) assertFolderExists(folders, folder)
  return {
    folders,
    ...(tree.pageInfo.hasNextPage ? { foldersTruncated: true } : {}),
  }
}

async function browse(gql: GraphQLClient, args: FindAssetsInput) {
  const data = await gql(BrowseAssetsQuery, {
    folder: args.folder ?? null,
    withFolders: !args.cursor,
    ...variablesOf(args),
  })
  return jsonResult({
    ...folderPage(data.assetFolderSubtree, args.folder),
    ...assetPage(data.assetSubtreeNodes),
  })
}

async function search(gql: GraphQLClient, args: FindAssetsInput, term: string) {
  const data = await gql(SearchAssetsQuery, {
    search: term,
    ...variablesOf(args),
  })
  return jsonResult(assetPage(data.assetSearchNodes))
}

export function registerAssetTools(server: ToolServer, gql: GraphQLClient) {
  server.registerTool(
    'find_assets',
    {
      title: 'Find assets',
      description: FIND_ASSETS_DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    (args) => {
      const term = args.query?.trim()
      return term ? search(gql, args, term) : browse(gql, args)
    },
  )
}
