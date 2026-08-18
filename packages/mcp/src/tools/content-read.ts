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
import {
  defaultVariantIdOf,
  documentIdOf,
  type ResolvedTreeRow,
  resolveTreeRow,
  type TreeKind,
  TreeKindSchema,
} from './resolve-row.js'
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
  'Find documents by name, slug path, metadata or draft content. Every term',
  'must match, by prefix ("abo pri" finds "About Pricing"); name and slug',
  'matches rank first. Only drafts are indexed, a few seconds behind live',
  'edits. Content matches span every variant, so a hit may be text only a',
  "non-default variant carries; get_document's `variants` tells them apart.",
  STAMP_NOTE,
].join(' ')

const GET_DESCRIPTION = [
  "Read a document's content live from the editing session, with the node ids",
  'edit_document addresses; a slot is `${nodeId}:${slotName}`. Pass the same',
  '`kind` find_documents searched (pages by default). A `$symbol-ref` node',
  'places a symbol whose content lives in its own document: read it with',
  '`kind: "symbol"`. `metadata` is null until something writes it. A stored',
  "`$link` carries the document's own id, not the row id writes take.",
  '`assembled: true` returns the page as a reader meets it, symbols expanded,',
  'for review only: its ids cannot be edited, it carries no metadata, and',
  'templates have no assembled form.',
  'Reports the `variantId` read and whether it is the baseline, plus `variants`',
  'when there are several; omitting `variant` reads the one the editor opens,',
  'which on a scheduled page need not be the baseline.',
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
      'Read the saved copy with symbols expanded; for review, not editing.',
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

/** The resolver answers `{ root }` or nothing; the JSON scalar types it as opaque. */
function staticContentOf(value: unknown): StaticDocument | null {
  if (typeof value !== 'object' || value === null) return null
  const document = value as StaticDocument
  return Array.isArray(document.root) ? document : null
}

function rowFields(node: ResolvedTreeRow): z.infer<typeof DocumentRowSchema> {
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

/** Naming the variant selects the draft; omitting it serves the published mirror, null until publish. */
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
  node: ResolvedTreeRow,
  defaultVariantId: string,
) {
  const documentId = documentIdOf(node) ?? defaultVariantId
  const variants = variantsOf(node)
  const variantId = selectVariant(variants, args.variant, defaultVariantId)
  return {
    variantId,
    isBaseline: variants[0]?.variantId === variantId,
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
      const defaultVariantId = defaultVariantIdOf(node)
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
