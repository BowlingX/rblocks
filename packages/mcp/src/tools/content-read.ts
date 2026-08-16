import type { StaticDocument, StaticNode } from '@rblocks/core/cms/static'

import { z } from 'zod'

import type { GraphQLClient } from '../graphql/client.js'
import type { ToolServer } from './guard.js'
import type { LiveReadResult } from './read-live.js'

import {
  DraftDocumentQuery,
  DraftSymbolQuery,
  FindDocumentsQuery,
  FindSymbolsQuery,
  FindTemplatesQuery,
} from '../graphql/operations.js'
import { resolveTreeRow, type TreeKind, TreeKindSchema } from './resolve-row.js'
import { errorResult, jsonResult } from './result.js'
import { STAMP_NOTE, STAMP_SHAPE, stampOf } from './stamps.js'
import {
  selectVariant,
  VariantSummarySchema,
  variantsOf,
} from './variants/resolve.js'

const KindSchema = TreeKindSchema.describe(
  'Which tree to search. Defaults to pages.',
)

const FIND_DESCRIPTION = [
  'Find documents by name, slug path, metadata or draft content.',
  'Every term must match and terms match by prefix, so "abo pri" finds',
  '"About Pricing". Name and slug matches rank above content matches.',
  'Searches draft content only (published content is not indexed) and lags a',
  'document someone is editing right now by a few seconds. Content matches span',
  'every variant of a document, which is returned once however many of its',
  'variants matched, so a hit may be text only a non-default variant carries;',
  "get_document's `variants` tells them apart.",
  STAMP_NOTE,
].join(' ')

const GET_DESCRIPTION = [
  "Read a document's current content as JSON, live from the editing session:",
  'it reflects what a human editing right now has typed, and the node ids it',
  'returns are the ones edit_document addresses. A slot is',
  '`${nodeId}:${slotName}`.',
  'A `$symbol-ref` node marks where a symbol is placed; its content lives in',
  "that symbol's own document, so read it by passing that symbol's row id with",
  '`kind: "symbol"`. A row id means nothing without the tree it came from, so',
  'pass the same `kind` find_documents searched; pages are the default.',
  'Also reports `metadata`, the stored document metadata, null until something',
  'writes it (a document type carries its defaults without materialising them).',
  'That is how a set_document_meta write is verified.',
  'Pass `assembled: true` instead to get the page as a reader meets it, with',
  'every symbol expanded in place. Better for reviewing headings and copy across',
  'a whole page, but those ids cannot be edited here and it reports no metadata,',
  'being served from the database rather than the live room. Not for templates.',
  'Reports the `variantId` it read and whether that is the baseline. A document',
  'holding more than one variant also reports `variants`; pass one of their ids',
  'as `variant` to read that one instead. Omitting `variant` reads whatever the',
  'editor opens: the variant published and in its window right now, else the',
  'baseline, so on a scheduled page that is not necessarily the baseline.',
  STAMP_NOTE,
].join(' ')

async function searchSymbols(gql: GraphQLClient, args: FindDocumentsInput) {
  const data = await gql(FindSymbolsQuery, {
    query: args.query,
    limit: args.limit ?? null,
  })
  return data.findSymbols?.nodes ?? []
}

async function searchTemplates(gql: GraphQLClient, args: FindDocumentsInput) {
  const data = await gql(FindTemplatesQuery, {
    query: args.query,
    limit: args.limit ?? null,
  })
  return data.findTemplates?.nodes ?? []
}

async function searchPages(gql: GraphQLClient, args: FindDocumentsInput) {
  const data = await gql(FindDocumentsQuery, {
    query: args.query,
    type: args.type ?? null,
    limit: args.limit ?? null,
  })
  return data.findDocuments?.nodes ?? []
}

export type FindDocumentsInput = z.infer<typeof FindInputSchema>

const FindInputSchema = z.object({
  query: z.string().min(1).describe('Search terms.'),
  kind: KindSchema.optional(),
  type: z
    .array(z.string())
    .optional()
    .describe('Restrict to these document types. Pages only.'),
  limit: z.number().int().min(1).max(200).optional(),
})

const DocumentRowSchema = z.object({
  rowId: z
    .string()
    .describe(
      'Pass this to get_document and edit_document, with the same `kind` this row came from.',
    ),
  name: z.string(),
  slugPath: z.string().nullish(),
  type: z.string().nullish(),
  documentId: z.string().nullish(),
  ...STAMP_SHAPE,
})

const FindOutputSchema = z.object({
  results: z.array(DocumentRowSchema),
})

const StaticNodeSchema: z.ZodType<StaticNode, StaticNode> = z.lazy(() =>
  z.object({
    id: z
      .string()
      .describe('The id edit_document addresses; a slot is `id:slotName`.'),
    type: z.string(),
    props: z.record(z.string(), z.unknown()),
    slotName: z.string().optional(),
    symbolId: z.string().optional(),
    children: z.array(StaticNodeSchema),
  }),
)

const GetOutputSchema = DocumentRowSchema.extend({
  variantId: z.string().optional(),
  isBaseline: z.boolean().optional(),
  variants: z
    .array(VariantSummarySchema)
    .optional()
    .describe('Only when the document holds more than one variant.'),
  content: z.object({ root: z.array(StaticNodeSchema) }).nullish(),
  metadata: z
    .record(z.string(), z.unknown())
    .nullish()
    .describe('Null until something writes it. Absent when `assembled`.'),
  names: z
    .record(z.string(), z.string())
    .optional()
    .describe('Editor-facing node names, by node id.'),
  inlinedSymbolIds: z.array(z.string()).optional(),
})

type GetOutput = z.infer<typeof GetOutputSchema>

const GetInputSchema = z.object({
  rowId: z.string().describe('Tree row id, as returned by find_documents.'),
  kind: TreeKindSchema.optional(),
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

export type GetDocumentInput = z.infer<typeof GetInputSchema>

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
      outputSchema: FindOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      const search = SEARCH_BY_KIND[args.kind ?? 'page']
      const nodes = await search(deps.gql, args)
      return jsonResult({
        results: nodes.flatMap((node) => (node ? [node] : [])),
      })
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

/** The resolver answers `{ root }` or nothing; the JSON scalar types it as opaque. */
function staticContentOf(value: unknown): StaticDocument | null {
  if (typeof value !== 'object' || value === null) return null
  const document = value as StaticDocument
  return Array.isArray(document.root) ? document : null
}

type ResolvedRow = NonNullable<Awaited<ReturnType<typeof resolveTreeRow>>>

function rowFields(node: ResolvedRow): z.infer<typeof DocumentRowSchema> {
  const stamps = stampOf(node)
  // A folder row carries none of the document fields, `type` only a page.
  if (!('slugPath' in node)) {
    return { rowId: node.rowId, name: node.name, ...stamps }
  }
  return {
    rowId: node.rowId,
    name: node.name,
    slugPath: node.slugPath,
    type: 'type' in node ? (node.type ?? null) : null,
    documentId: node.documentId,
    ...stamps,
  }
}

function liveFields(
  live: LiveReadResult,
): Pick<GetOutput, 'content' | 'metadata' | 'names' | 'inlinedSymbolIds'> {
  return {
    content: live.content,
    metadata: live.metadata,
    ...(Object.keys(live.names).length > 0 ? { names: live.names } : {}),
    inlinedSymbolIds: [],
  }
}

/**
 * Naming the variant selects the draft; omitting it serves the published
 * mirror, null until someone publishes.
 */
async function draftNode(
  gql: GraphQLClient,
  args: GetDocumentInput,
  variantId: string,
) {
  if (args.kind === 'symbol') {
    const data = await gql(DraftSymbolQuery, { rowId: args.rowId, variantId })
    return data.symbolTrees?.nodes?.[0]
  }
  const data = await gql(DraftDocumentQuery, { rowId: args.rowId, variantId })
  return data.documentTrees?.nodes?.[0]
}

async function draftOf(
  gql: GraphQLClient,
  args: GetDocumentInput,
  variantId: string,
): Promise<Pick<GetOutput, 'content' | 'inlinedSymbolIds'>> {
  const node = await draftNode(gql, args, variantId)
  if (!node || !('resolvedDocument' in node)) {
    return { content: null, inlinedSymbolIds: [] }
  }
  return {
    content: staticContentOf(node.resolvedDocument),
    inlinedSymbolIds: node.inlinedSymbolIds,
  }
}

/** Pages and symbols resolve their references; a template holds no resolved content. */
function assembledProblem(tree: TreeKind, assembled: boolean | undefined) {
  if (!assembled || tree !== 'template') return null
  return '`assembled` expands symbol references into resolved content, which a template does not carry; read it without `assembled`.'
}

async function variantFields(
  deps: ContentReadDeps,
  args: GetDocumentInput,
  node: unknown,
  defaultVariantId: string,
) {
  const documentId = documentIdOf(node) ?? defaultVariantId
  const variants = variantsOf(node)
  const variantId = selectVariant(variants, args.variant, defaultVariantId)
  return {
    variantId,
    isBaseline: variants[0]?.variantId === variantId,
    // Only worth reporting where there is a choice to make.
    ...(variants.length > 1 ? { variants } : {}),
    ...(args.assembled
      ? await draftOf(deps.gql, args, variantId)
      : liveFields(await deps.readLive({ variantId, documentId }))),
  }
}

function registerGet(server: ToolServer, deps: ContentReadDeps) {
  server.registerTool(
    'get_document',
    {
      title: 'Get document',
      description: GET_DESCRIPTION,
      inputSchema: GetInputSchema,
      outputSchema: GetOutputSchema,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (args) => {
      const tree = args.kind ?? 'page'
      const blocked = assembledProblem(tree, args.assembled)
      if (blocked) return errorResult(blocked)

      const node = await resolveTreeRow(deps.gql, args.rowId, tree)
      if (!node) {
        return errorResult(
          `No ${tree} tree row "${args.rowId}". If this row came from a different tree, pass \`kind\`; find_documents reports which tree it searched.`,
        )
      }
      const defaultVariantId = variantOf(node)
      if (!defaultVariantId) return jsonResult(rowFields(node))

      return jsonResult({
        ...rowFields(node),
        ...(await variantFields(deps, args, node, defaultVariantId)),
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
