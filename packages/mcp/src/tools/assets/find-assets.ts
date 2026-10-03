import * as z from 'zod'

import type { McpBrowseAssetsQuery } from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'
import type { ToolServer } from '#tools/guard.js'

import { BrowseAssetsQuery, SearchAssetsQuery } from '#graphql/operations.js'
import { jsonResult } from '#tools/result.js'
import { STAMP_NOTE } from '#tools/stamps.js'
import { ToolError } from '#tools/tool-error.js'

import type { TreeResult } from './result-schemas.js'

import { assetResults, folderResults } from './asset-results.js'
import {
  ASSET_CATEGORIES,
  AssetResultSchema,
  TreeResultSchema,
} from './result-schemas.js'

const FIND_ASSETS_DESCRIPTION = [
  'Find assets in the media library. Without `query` it lists every asset and',
  'names the folders under `folders`, so `folder` can narrow a follow-up to one',
  'subtree; a `query` matches filename, alt text, tags and folder names across',
  'the whole tree.',
  'Reference an asset by its `assetId` (not `nodeRowId`, the library entry),',
  'and only in state `ready`. Dimensions and thumbhash are reported but need',
  'not be passed; edit_document stores them from the row.',
  '`nextCursor` continues a listing; `foldersTruncated` means more folders',
  'exist than were listed. Rows carry the metadata update_asset patches:',
  '`altText`, `caption`, `watermark`, `watermarkPosition`, `tags` and',
  '`customMetadata`. Alt text applies everywhere the',
  'asset appears; set `alt` on a prop to word it differently in one place.',
  STAMP_NOTE,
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
      'Folder row id from `folders`, listing it and everything nested inside; ignored while searching.',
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
