import {
  collectSymbolRefs,
  inlineSymbols,
  type Permission,
  type StaticDocument,
} from '@rblocks/core/cms/static'
import { loadOneWithPgClient, type PgClient } from 'postgraphile/@dataplan/pg'
import {
  context,
  lambda,
  list,
  type FieldArgs,
  type Step,
} from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import { claimHasPermission } from '#lib/permissions.js'
import { serializeFromBinary } from '#lib/serialize.js'

import type { AppPgSettings } from '../types.js'

type VariantStrategy =
  | { kind: 'published'; at: Date }
  | { kind: 'draft'; variantId: string | null }

interface ResolvedVariantRow {
  document_id: string
  data?: Buffer | null
  current_content?: unknown
  published_data?: unknown
}

interface ResolvedDocumentJson {
  root: StaticDocument['root']
  inlinedSymbolIds: string[]
}

async function resolvePathId(
  client: PgClient,
  slugPath: string,
  resolveFunction: string,
) {
  const { rows } = await client.query<Record<string, unknown>>({
    text: `select id from ${resolveFunction}($1)`,
    values: [slugPath],
  })
  return (rows[0]?.['id'] as string) ?? null
}

async function loadVariantsForDocs(
  client: PgClient,
  docIds: string[],
  strategy: VariantStrategy,
): Promise<readonly ResolvedVariantRow[]> {
  if (docIds.length === 0) return []
  if (strategy.kind === 'published') {
    const { rows } = await client.query<ResolvedVariantRow>({
      text: `select v.document_id, v.published_data
             from unnest($1::uuid[]) as doc_id,
                  lateral app_public.resolve_active_variant(doc_id, $2) as v
             where v.published_data is not null`,
      values: [docIds, strategy.at],
    })
    return rows
  }
  // Draft: prefer the requested variantId when it belongs to the document;
  // otherwise fall back to the baseline (lowest order_index) so symbol
  // children of a page resolve to *their own* baseline even when the page
  // is being previewed with a non-baseline variantId.
  const { rows } = await client.query<ResolvedVariantRow>({
    text: `with requested as (
             select doc_id,
               coalesce(
                 (select id from app_public.document_variant
                  where id = $2 and document_id = doc_id),
                 app_private.baseline_variant_id(doc_id)
               ) as variant_id
             from unnest($1::uuid[]) as doc_id
           )
           select v.document_id, v.data, v.current_content, v.published_data
           from requested r
           join app_public.document_variant v on v.id = r.variant_id`,
    values: [docIds, strategy.variantId],
  })
  return rows
}

function rowToStaticDoc(
  row: ResolvedVariantRow,
  strategy: VariantStrategy,
): StaticDocument | null {
  if (strategy.kind === 'published') {
    return (row.published_data as StaticDocument | null) ?? null
  }
  if (row.current_content) return row.current_content as StaticDocument
  if (row.data && row.data.length > 0) {
    return serializeFromBinary(row.data).staticDoc
  }
  if (row.published_data) return row.published_data as StaticDocument
  return null
}

async function fetchSymbolsRecursive(
  client: PgClient,
  rootDocIds: string[],
  strategy: VariantStrategy,
): Promise<Map<string, StaticDocument>> {
  const symbolMap = new Map<string, StaticDocument>()
  const visited = new Set<string>()
  let queue = rootDocIds.filter((id) => !visited.has(id))

  while (queue.length > 0) {
    for (const id of queue) visited.add(id)
    // oxlint-disable-next-line no-await-in-loop
    const rows = await loadVariantsForDocs(client, queue, strategy)
    const nextQueue: string[] = []
    for (const row of rows) {
      const symbolDoc = rowToStaticDoc(row, strategy)
      if (!symbolDoc) continue
      symbolMap.set(row.document_id, symbolDoc)
      for (const ref of collectSymbolRefs(symbolDoc.root)) {
        if (!visited.has(ref)) nextQueue.push(ref)
      }
    }
    queue = nextQueue
  }

  return symbolMap
}

function permissionsAllow(
  permissionClaim: string,
  strategy: VariantStrategy,
): boolean {
  const required: Permission =
    strategy.kind === 'published' ? 'content_read_published' : 'content_read'
  return claimHasPermission(permissionClaim, required)
}

function permissionClaimStep() {
  return lambda(
    context().get('pgSettings'),
    (settings: AppPgSettings | null) =>
      settings?.['jwt.claims.permissions'] ?? '',
  )
}

async function resolveDocumentJson(
  client: PgClient,
  documentId: string,
  strategy: VariantStrategy,
): Promise<ResolvedDocumentJson | null> {
  const rows = await loadVariantsForDocs(client, [documentId], strategy)
  if (rows.length === 0) return null
  const pageDoc = rowToStaticDoc(rows[0]!, strategy)
  if (!pageDoc) return null

  const directRefs = collectSymbolRefs(pageDoc.root)
  if (directRefs.length === 0) {
    return { root: pageDoc.root, inlinedSymbolIds: [] }
  }

  const symbolMap = await fetchSymbolsRecursive(client, directRefs, strategy)
  // Inlined symbol IDs = transitive set of every symbol document successfully
  // resolved during the walk. Equivalent to the set of keys in symbolMap.
  return {
    root: inlineSymbols(pageDoc.root, symbolMap),
    inlinedSymbolIds: [...symbolMap.keys()],
  }
}

function parseAt(raw: unknown): Date {
  if (raw == null) return new Date()
  if (raw instanceof Date) return raw
  const d = new Date(raw as string)
  return Number.isNaN(d.getTime()) ? new Date() : d
}

function strategyFromArgs(at: unknown, variantId: unknown): VariantStrategy {
  if (variantId != null) {
    return {
      kind: 'draft',
      variantId:
        typeof variantId === 'string' && variantId.length > 0
          ? variantId
          : null,
    }
  }
  return { kind: 'published', at: parseAt(at) }
}

export const ResolveDocumentPlugin = extendSchema((build) => {
  const documentTreeResource =
    build.input.pgRegistry.pgResources['document_tree']
  const symbolTreeResource = build.input.pgRegistry.pgResources['symbol_tree']
  const publishedTreeResource =
    build.input.pgRegistry.pgResources['published_tree']
  const executor = documentTreeResource!.executor

  // One factory across PageNode/Symbol/PublishedTree keeps the permission gate
  // single-source rather than repeating it per field.
  function makeFieldPlan<T>(
    empty: T,
    project: (resolved: ResolvedDocumentJson) => T,
  ) {
    return (
      $record: { get(key: 'document_id'): Step<unknown> },
      fieldArgs: FieldArgs,
    ) => {
      const $documentId = $record.get('document_id')
      const $at = fieldArgs.getRaw(['at'])
      const $variantId = fieldArgs.getRaw(['variantId'])
      return loadOneWithPgClient(
        executor,
        list([$documentId, $at, $variantId, permissionClaimStep()]),
        (client, batch) =>
          Promise.all(
            batch.map(async ([documentId, at, variantId, permissions]) => {
              if (!documentId) return empty
              const strategy = strategyFromArgs(at, variantId)
              if (!permissionsAllow(permissions as string, strategy))
                return empty
              const resolved = await resolveDocumentJson(
                client,
                documentId as string,
                strategy,
              )
              return resolved ? project(resolved) : empty
            }),
          ),
      )
    }
  }

  const resolvedDocumentPlan = makeFieldPlan<{
    root: ResolvedDocumentJson['root']
  } | null>(null, (resolved) => ({ root: resolved.root }))

  const inlinedSymbolIdsPlan = makeFieldPlan<string[]>(
    [],
    (resolved) => resolved.inlinedSymbolIds,
  )

  return {
    typeDefs: gql`
      extend type Query {
        """
        Resolves a page by its URL slug path (e.g. \`products/widgets\`).
        Returns the published mirror row at the given moment. Requires the
        \`content_read_published\` permission. Use the \`resolvedDocument\` field
        to get the fully assembled page content with all symbols inlined.
        """
        resolvePublishedPage(slugPath: String!, at: Datetime): PublishedTree

        """
        Resolves a page by its URL slug path. Returns the current draft of the
        named variant (defaults to the baseline). Requires authentication.
        Falls back to published content for symbols.
        """
        resolvePage(slugPath: String!, variantId: UUID): DocumentTree

        """
        Resolves a symbol by its path (e.g. \`navigation/header\`). Returns the
        symbol whose resolved content reflects the published version at the given
        moment. Symbols have no published tree mirror, so the row is read from the
        draft symbol tree and requires the \`content_read\` permission.
        """
        resolvePublishedSymbol(slugPath: String!, at: Datetime): SymbolTree

        """
        Resolves a symbol by its path. Returns the current draft of the named variant
        (defaults to the baseline). Requires authentication.
        """
        resolveSymbol(slugPath: String!, variantId: UUID): SymbolTree
      }

      extend type PageNode {
        """
        The fully resolved document content as JSON. All \`$symbol-ref\` nodes are
        replaced inline with the referenced symbol's content, recursively. The same
        variant-selection \`at\` (or \`variantId\` for draft) is propagated into
        nested symbols. Only computed when requested.
        """
        resolvedDocument(at: Datetime, variantId: UUID): JSON

        """
        Document IDs of every symbol embedded in this page's resolved
        document, transitively. Use as Next.js cache tags so symbol
        republishes invalidate embedding pages automatically.
        """
        inlinedSymbolIds(at: Datetime, variantId: UUID): [UUID!]!
      }

      extend type Symbol {
        """
        The fully resolved symbol content as JSON. Nested symbol references are
        inlined recursively. Only computed when requested.
        """
        resolvedDocument(at: Datetime, variantId: UUID): JSON

        """
        Document IDs of every symbol embedded transitively in this symbol's
        resolved content. Tag-equivalent of PageNode.inlinedSymbolIds.
        """
        inlinedSymbolIds(at: Datetime, variantId: UUID): [UUID!]!
      }

      extend type PublishedTree {
        """
        Resolved document content for the published row. Returns null for
        folder rows (no document_id).
        """
        resolvedDocument(at: Datetime, variantId: UUID): JSON

        """
        Document IDs of every symbol embedded transitively in this row's
        resolved content. Empty for folder rows.
        """
        inlinedSymbolIds(at: Datetime, variantId: UUID): [UUID!]!
      }
    `,
    objects: {
      Query: {
        plans: {
          // fallow-ignore-next-line code-duplication
          resolvePublishedPage(_$root, fieldArgs) {
            const $slugPath = fieldArgs.getRaw(['slugPath'])
            const $id = loadOneWithPgClient(
              executor,
              $slugPath,
              (client, slugPaths) =>
                Promise.all(
                  slugPaths.map((s) =>
                    resolvePathId(
                      client,
                      s,
                      'app_public.resolve_published_path',
                    ),
                  ),
                ),
            )
            return publishedTreeResource!.get({ id: $id })
          },
          // fallow-ignore-next-line code-duplication
          resolvePage(_$root, fieldArgs) {
            const $slugPath = fieldArgs.getRaw(['slugPath'])
            const $id = loadOneWithPgClient(
              executor,
              $slugPath,
              (client, slugPaths) =>
                Promise.all(
                  slugPaths.map((s) =>
                    resolvePathId(client, s, 'app_public.resolve_tree_path'),
                  ),
                ),
            )
            return documentTreeResource!.get({ id: $id })
          },
          // fallow-ignore-next-line code-duplication
          resolvePublishedSymbol(_$root, fieldArgs) {
            const $slugPath = fieldArgs.getRaw(['slugPath'])
            const $id = loadOneWithPgClient(
              executor,
              $slugPath,
              (client, slugPaths) =>
                Promise.all(
                  slugPaths.map((s) =>
                    resolvePathId(client, s, 'app_public.resolve_symbol_path'),
                  ),
                ),
            )
            return symbolTreeResource!.get({ id: $id })
          },
          // fallow-ignore-next-line code-duplication
          resolveSymbol(_$root, fieldArgs) {
            const $slugPath = fieldArgs.getRaw(['slugPath'])
            const $id = loadOneWithPgClient(
              executor,
              $slugPath,
              (client, slugPaths) =>
                Promise.all(
                  slugPaths.map((s) =>
                    resolvePathId(client, s, 'app_public.resolve_symbol_path'),
                  ),
                ),
            )
            return symbolTreeResource!.get({ id: $id })
          },
        },
      },
      PageNode: {
        plans: {
          resolvedDocument: resolvedDocumentPlan,
          inlinedSymbolIds: inlinedSymbolIdsPlan,
        },
      },
      Symbol: {
        plans: {
          resolvedDocument: resolvedDocumentPlan,
          inlinedSymbolIds: inlinedSymbolIdsPlan,
        },
      },
      PublishedTree: {
        plans: {
          resolvedDocument: resolvedDocumentPlan,
          inlinedSymbolIds: inlinedSymbolIdsPlan,
        },
      },
    },
  }
}, 'ResolveDocumentPlugin')
