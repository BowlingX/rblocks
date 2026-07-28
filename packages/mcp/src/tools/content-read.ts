import type { McpServer } from '@modelcontextprotocol/server'

import { z } from 'zod'

import type { GraphQLClient } from '../graphql/client.js'
import type { LiveReadResult } from './read-live.js'

import {
  DraftDocumentQuery,
  FindDocumentsQuery,
  FindSymbolsQuery,
  FindTemplatesQuery,
  ListAssetsQuery,
  ResolvePageQuery,
  SearchAssetsQuery,
} from '../graphql/operations.js'
import { assetResults } from './asset-results.js'
import { errorResult, jsonResult } from './result.js'

const KindSchema = z
  .enum(['page', 'symbol', 'template'])
  .describe('Which tree to search. Defaults to pages.')

const FIND_DESCRIPTION = [
  'Find documents by name, slug path, metadata or draft content.',
  'Every term must match and terms match by prefix, so "abo pri" finds',
  '"About Pricing". Name and slug matches rank above content matches.',
  'Searches draft content only — published content is not indexed — and lags',
  'a document someone is editing right now by a few seconds.',
].join(' ')

const GET_DESCRIPTION = [
  "Read a document's current content as JSON, live from the editing session —",
  'so it reflects what a human editing right now has typed, and the node ids it',
  'returns are the ones edit_document will address.',
  'Node ids address nodes for editing, and a slot is `${nodeId}:${slotName}`.',
  'A `$symbol-ref` node marks where a symbol is placed; its content lives in',
  "that symbol's own document, so read or edit it by opening that document.",
  'Also reports `metadata`, the stored document metadata — null until something',
  'writes it, since a document type carries its defaults without materialising',
  'them — which is how a set_document_meta write is verified.',
  'Pass `assembled: true` instead to get the page as a reader meets it, with',
  'every symbol expanded in place — better for reviewing headings and copy',
  'across a whole page, but those ids cannot be edited here and it reports no',
  'metadata, being served from the database rather than the live room.',
].join(' ')

const FIND_ASSETS_DESCRIPTION = [
  'Find assets in the media library by filename, alt text, tags or the names of',
  'the folders holding them. Asset props and richtext asset nodes reference an',
  'asset by id, never by URL, so use this to obtain the id before writing one:',
  'that id is `assetId`, not `nodeRowId`, which addresses the library entry',
  'holding it. Only assets in the `ready` state can be referenced; anything',
  'else is still being processed. Images and videos also report their intrinsic',
  'width and height, and images a thumbhash placeholder — a page reserves the',
  'right space with them before the image loads, so edit_document stores them',
  'alongside the id and there is no need to pass them.',
].join(' ')

interface FindArgs {
  query: string
  kind?: 'page' | 'symbol' | 'template'
  type?: string[]
  limit?: number
}

async function searchSymbols(gql: GraphQLClient, args: FindArgs) {
  const data = await gql(FindSymbolsQuery, {
    query: args.query,
    limit: args.limit ?? null,
  })
  return data.findSymbols?.nodes ?? []
}

async function searchTemplates(gql: GraphQLClient, args: FindArgs) {
  const data = await gql(FindTemplatesQuery, {
    query: args.query,
    limit: args.limit ?? null,
  })
  return data.findTemplates?.nodes ?? []
}

async function searchPages(gql: GraphQLClient, args: FindArgs) {
  const data = await gql(FindDocumentsQuery, {
    query: args.query,
    type: args.type ?? null,
    limit: args.limit ?? null,
  })
  return data.findDocuments?.nodes ?? []
}

const SEARCH_BY_KIND = {
  symbol: searchSymbols,
  template: searchTemplates,
  page: searchPages,
} as const

function registerFind(server: McpServer, deps: ContentReadDeps) {
  server.registerTool(
    'find_documents',
    {
      title: 'Find documents',
      description: FIND_DESCRIPTION,
      inputSchema: z.object({
        query: z.string().min(1).describe('Search terms.'),
        kind: KindSchema.optional(),
        type: z
          .array(z.string())
          .optional()
          .describe('Restrict to these document types. Pages only.'),
        limit: z.number().int().min(1).max(200).optional(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args: FindArgs) => {
      const search = SEARCH_BY_KIND[args.kind ?? 'page']
      return jsonResult({ results: await search(deps.gql, args) })
    },
  )
}

function variantOf(node: unknown): string | undefined {
  if (typeof node !== 'object' || node === null) return undefined
  const record = node as { defaultVariant?: { rowId?: string } }
  return record.defaultVariant?.rowId
}

function documentIdOf(node: unknown): string | undefined {
  if (typeof node !== 'object' || node === null) return undefined
  const record = node as { documentId?: string | null }
  return record.documentId ?? undefined
}

/**
 * Naming the variant selects the draft; omitting it serves the published
 * mirror, null until someone publishes.
 */
async function draftOf(gql: GraphQLClient, rowId: string, variantId: string) {
  const draft = await gql(DraftDocumentQuery, { rowId, variantId })
  const node = draft.documentTrees?.nodes?.[0]
  if (!node || !('resolvedDocument' in node)) {
    return { content: null, inlinedSymbolIds: [] as string[] }
  }
  return {
    content: node.resolvedDocument,
    inlinedSymbolIds: node.inlinedSymbolIds,
  }
}

function registerGet(server: McpServer, deps: ContentReadDeps) {
  server.registerTool(
    'get_document',
    {
      title: 'Get document',
      description: GET_DESCRIPTION,
      inputSchema: z.object({
        rowId: z
          .string()
          .describe('Tree row id, as returned by find_documents.'),
        assembled: z
          .boolean()
          .optional()
          .describe(
            'Expand symbols in place and read the saved copy instead of the live session. For review, not for editing.',
          ),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ rowId, assembled }) => {
      const data = await deps.gql(ResolvePageQuery, { rowId })
      const node = data.documentTrees?.nodes?.[0]
      if (!node) {
        return errorResult(
          `No document tree row "${rowId}". Use find_documents to obtain a row id.`,
        )
      }
      const variantId = variantOf(node)
      if (!variantId) return jsonResult(node)

      if (assembled) {
        return jsonResult({
          ...node,
          ...(await draftOf(deps.gql, rowId, variantId)),
        })
      }
      const documentId = documentIdOf(node) ?? variantId
      const live = await deps.readLive({ variantId, documentId })
      return jsonResult({
        ...node,
        content: live.content,
        metadata: live.metadata,
        inlinedSymbolIds: [],
      })
    },
  )
}

function registerFindAssets(server: McpServer, deps: ContentReadDeps) {
  server.registerTool(
    'find_assets',
    {
      title: 'Find assets',
      description: FIND_ASSETS_DESCRIPTION,
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe('Search terms. Omit to list the library root.'),
        limit: z.number().int().min(1).max(100).optional(),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query, limit }) => {
      const term = query?.trim()
      if (!term) {
        const listed = await deps.gql(ListAssetsQuery, { limit: limit ?? 25 })
        return jsonResult({
          results: assetResults(listed.assetFolderNodes?.nodes ?? []),
        })
      }
      const found = await deps.gql(SearchAssetsQuery, {
        search: term,
        limit: limit ?? 25,
      })
      return jsonResult({
        results: assetResults(found.assetSearchNodes?.nodes ?? []),
      })
    },
  )
}

export interface ContentReadDeps {
  gql: GraphQLClient
  /** Reads the document's live room state, which the database copy trails. */
  readLive: (target: {
    variantId: string
    documentId: string
  }) => Promise<LiveReadResult>
}

export function registerContentReadTools(
  server: McpServer,
  deps: ContentReadDeps,
) {
  registerFind(server, deps)
  registerGet(server, deps)
  registerFindAssets(server, deps)
}
