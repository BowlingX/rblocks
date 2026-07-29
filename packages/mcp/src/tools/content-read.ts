import { z } from 'zod'

import type { GraphQLClient } from '../graphql/client.js'
import type { ToolServer } from './guard.js'
import type { LiveReadResult } from './read-live.js'

import {
  DraftDocumentQuery,
  FindDocumentsQuery,
  FindSymbolsQuery,
  FindTemplatesQuery,
  ResolvePageQuery,
} from '../graphql/operations.js'
import { errorResult, jsonResult } from './result.js'
import { selectVariant, variantsOf } from './variants/resolve.js'

const KindSchema = z
  .enum(['page', 'symbol', 'template'])
  .describe('Which tree to search. Defaults to pages.')

const FIND_DESCRIPTION = [
  'Find documents by name, slug path, metadata or draft content.',
  'Every term must match and terms match by prefix, so "abo pri" finds',
  '"About Pricing". Name and slug matches rank above content matches.',
  'Searches draft content only — published content is not indexed — and lags',
  'a document someone is editing right now by a few seconds. Content matches',
  'span every variant of a document, which is returned once however many of its',
  'variants matched, so a hit may be text that only a non-default variant',
  "carries; get_document's `variants` is what tells them apart.",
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
  'Reports the `variantId` it read and whether that is the baseline. A document',
  'holding more than one variant also reports `variants`; pass one of their ids',
  'as `variant` to read that one instead. Omitting `variant` reads whatever the',
  'editor opens — the variant published and in its window right now, else the',
  'baseline — so on a scheduled page that is not necessarily the baseline.',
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

const FindInputSchema = z.object({
  query: z.string().min(1).describe('Search terms.'),
  kind: KindSchema.optional(),
  type: z
    .array(z.string())
    .optional()
    .describe('Restrict to these document types. Pages only.'),
  limit: z.number().int().min(1).max(200).optional(),
})

const GetInputSchema = z.object({
  rowId: z.string().describe('Tree row id, as returned by find_documents.'),
  assembled: z
    .boolean()
    .optional()
    .describe(
      'Expand symbols in place and read the saved copy instead of the live session. For review, not for editing.',
    ),
  variant: z
    .string()
    .optional()
    .describe(
      'Variant id to read, from the `variants` this tool reports. Omit for the variant the editor opens.',
    ),
})

const SEARCH_BY_KIND = {
  symbol: searchSymbols,
  template: searchTemplates,
  page: searchPages,
} as const

function registerFind(server: ToolServer, deps: ContentReadDeps) {
  server.registerTool(
    'find_documents',
    {
      title: 'Find documents',
      description: FIND_DESCRIPTION,
      inputSchema: FindInputSchema,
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

function registerGet(server: ToolServer, deps: ContentReadDeps) {
  server.registerTool(
    'get_document',
    {
      title: 'Get document',
      description: GET_DESCRIPTION,
      inputSchema: GetInputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ rowId, assembled, variant }) => {
      const data = await deps.gql(ResolvePageQuery, { rowId })
      const node = data.documentTrees?.nodes?.[0]
      if (!node) {
        return errorResult(
          `No document tree row "${rowId}". Use find_documents to obtain a row id.`,
        )
      }
      const defaultVariantId = variantOf(node)
      if (!defaultVariantId) return jsonResult(node)

      const documentId = documentIdOf(node) ?? defaultVariantId
      const variants = variantsOf(node)
      const variantId = selectVariant(variants, variant, defaultVariantId)
      const read = {
        variantId,
        isBaseline: variants[0]?.variantId === variantId,
        // Only worth reporting where there is a choice to make.
        ...(variants.length > 1 ? { variants } : {}),
      }

      if (assembled) {
        return jsonResult({
          ...node,
          ...read,
          ...(await draftOf(deps.gql, rowId, variantId)),
        })
      }
      const live = await deps.readLive({ variantId, documentId })
      return jsonResult({
        ...node,
        ...read,
        content: live.content,
        metadata: live.metadata,
        ...(Object.keys(live.names).length > 0 ? { names: live.names } : {}),
        inlinedSymbolIds: [],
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
  server: ToolServer,
  deps: ContentReadDeps,
) {
  registerFind(server, deps)
  registerGet(server, deps)
}
