import {
  collectSymbolRefs,
  inlineSymbols,
  type Permission,
  type StaticDocument,
} from '@rblocks/core/cms/static'
import {
  loadOneWithPgClient,
  type PgClient,
  type PgCodecWithAttributes,
  type PgResource,
} from 'postgraphile/@dataplan/pg'
import { context, lambda, type Step } from 'postgraphile/grafast'
import { extendSchema, gql } from 'postgraphile/utils'

import type {
  PageNodeResolvedDocumentArgs,
  QueryResolvePageArgs,
} from '#gql-types.js'

import { claimHasPermission } from '#lib/permissions.js'
import { serializeFromBinary } from '#lib/serialize.js'

import type { AppPgSettings, TypedFieldArgs } from '../types.js'

interface VariantStrategy {
  at: Date
  /** Present in draft mode; null previews the date-resolved default draft. */
  draftVariantId?: string | null
  /** Draft mode only: inline published symbol content instead of drafts. */
  publishedSymbols?: boolean
}

function isDraft(strategy: VariantStrategy) {
  return strategy.draftVariantId !== undefined
}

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
  if (!isDraft(strategy)) {
    const { rows } = await client.query<ResolvedVariantRow>({
      text: `select v.document_id, v.published_data
             from unnest($1::uuid[]) as doc_id,
                  lateral app_public.resolve_active_variant(doc_id, $2) as v
             where v.published_data is not null`,
      values: [docIds, strategy.at],
    })
    return rows
  }
  // The requested variantId only matches its own document; symbol children
  // fall through to the variant active at `at` to simulate scheduled takeovers.
  const { rows } = await client.query<ResolvedVariantRow>({
    text: `with requested as (
             select doc_id,
               coalesce(
                 (select id from app_public.document_variant
                  where id = $2 and document_id = doc_id),
                 app_private.resolve_default_variant_id(doc_id, $3)
               ) as variant_id
             from unnest($1::uuid[]) as doc_id
           )
           select v.document_id, v.data, v.current_content, v.published_data
           from requested r
           join app_public.document_variant v on v.id = r.variant_id`,
    values: [docIds, strategy.draftVariantId, strategy.at],
  })
  return rows
}

function rowToStaticDoc(
  row: ResolvedVariantRow,
  strategy: VariantStrategy,
): StaticDocument | null {
  if (!isDraft(strategy)) {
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
  const required: Permission = isDraft(strategy)
    ? 'content_read'
    : 'content_read_published'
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

  const symbolStrategy: VariantStrategy = strategy.publishedSymbols
    ? { at: strategy.at }
    : strategy
  const symbolMap = await fetchSymbolsRecursive(
    client,
    directRefs,
    symbolStrategy,
  )
  return {
    root: inlineSymbols(pageDoc.root, symbolMap),
    inlinedSymbolIds: [...symbolMap.keys()],
  }
}

function parseAt(raw: string | null | undefined): Date {
  if (raw == null) return new Date()
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? new Date() : d
}

function strategyFromArgs(
  at: string | null | undefined,
  variantId: string | null | undefined,
  publishedSymbols: boolean | null | undefined,
): VariantStrategy {
  if (variantId != null) {
    return {
      at: parseAt(at),
      draftVariantId: variantId.length > 0 ? variantId : null,
      publishedSymbols: publishedSymbols === true,
    }
  }
  return { at: parseAt(at) }
}

export const ResolveDocumentPlugin = extendSchema((build) => {
  const documentTreeResource =
    build.input.pgRegistry.pgResources['document_tree']
  const symbolTreeResource = build.input.pgRegistry.pgResources['symbol_tree']
  const publishedTreeResource =
    build.input.pgRegistry.pgResources['published_tree']
  const executor = documentTreeResource!.executor

  function makeFieldPlan<T>(
    empty: T,
    project: (resolved: ResolvedDocumentJson) => T,
    attr: 'document_id' | 'id' = 'document_id',
  ) {
    return (
      $record: { get(key: 'document_id' | 'id'): Step<string | null> },
      fieldArgs: TypedFieldArgs<PageNodeResolvedDocumentArgs>,
    ) => {
      return loadOneWithPgClient(
        executor,
        [
          $record.get(attr),
          fieldArgs.getRaw('at'),
          fieldArgs.getRaw('variantId'),
          fieldArgs.getRaw('publishedSymbols'),
          permissionClaimStep(),
        ],
        (client, batch) =>
          Promise.all(
            batch.map(
              async ([
                documentId,
                at,
                variantId,
                publishedSymbols,
                permissions,
              ]) => {
                if (!documentId) return empty
                const strategy = strategyFromArgs(
                  at,
                  variantId,
                  publishedSymbols,
                )
                if (!permissionsAllow(permissions, strategy)) return empty
                const resolved = await resolveDocumentJson(
                  client,
                  documentId,
                  strategy,
                )
                return resolved ? project(resolved) : empty
              },
            ),
          ),
      )
    }
  }

  const plansFor = (attr: 'document_id' | 'id') => ({
    resolvedDocument: makeFieldPlan<{
      root: ResolvedDocumentJson['root']
    } | null>(null, (resolved) => ({ root: resolved.root }), attr),
    inlinedSymbolIds: makeFieldPlan<string[]>(
      [],
      (resolved) => resolved.inlinedSymbolIds,
      attr,
    ),
  })

  const treePlans = plansFor('document_id')
  const documentPlans = plansFor('id')

  function resolveBySlugPath<
    R extends PgResource<string, PgCodecWithAttributes>,
  >(resource: R | undefined, fieldName: string, resolveFunction: string) {
    if (!resource) throw new Error(`pgResource missing for ${fieldName}`)
    return (
      _$root: Step,
      fieldArgs: TypedFieldArgs<Pick<QueryResolvePageArgs, 'slugPath'>>,
    ) => {
      const $id = loadOneWithPgClient(
        executor,
        fieldArgs.getRaw('slugPath'),
        (client, slugPaths) =>
          Promise.all(
            slugPaths.map((s) => resolvePathId(client, s, resolveFunction)),
          ),
      )
      return resource.get({ id: $id })
    }
  }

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
        draft symbol tree; readable with \`content_read\` or \`content_read_published\`
        so the public renderer can resolve layout symbols by slug.
        """
        resolvePublishedSymbol(slugPath: String!, at: Datetime): SymbolTree

        """
        Resolves a symbol by its path. Returns the current draft of the named variant
        (defaults to the baseline). Requires authentication.
        """
        resolveSymbol(slugPath: String!, variantId: UUID): SymbolTree
      }

      extend type Document {
        """
        The fully resolved content of this document as JSON, with all \`$symbol-ref\`
        nodes replaced inline recursively. With \`variantId\`, returns that draft
        variant; nested symbols resolve to their variant active at \`at\` (else their
        baseline). With \`publishedSymbols\` (draft mode only) nested symbols inline
        their published content instead, for documents that never publish themselves
        (templates). Null when unreadable or empty. Only computed when requested.
        """
        resolvedDocument(
          at: Datetime
          variantId: UUID
          publishedSymbols: Boolean
        ): JSON

        """
        Document IDs of every symbol embedded transitively in this document's
        resolved content.
        """
        inlinedSymbolIds(
          at: Datetime
          variantId: UUID
          publishedSymbols: Boolean
        ): [UUID!]!
      }

      extend type PageNode {
        """
        The fully resolved document content as JSON. All \`$symbol-ref\` nodes are
        replaced inline with the referenced symbol's content, recursively. \`at\`
        selects the variant window: in published mode for the page and all nested
        symbols, in draft mode (\`variantId\` given) for nested symbols only.
        \`publishedSymbols\` applies in draft mode only and inlines published
        symbol content instead. Only computed when requested.
        """
        resolvedDocument(
          at: Datetime
          variantId: UUID
          publishedSymbols: Boolean
        ): JSON

        """
        Document IDs of every symbol embedded in this page's resolved
        document, transitively. Use as Next.js cache tags so symbol
        republishes invalidate embedding pages automatically.
        """
        inlinedSymbolIds(
          at: Datetime
          variantId: UUID
          publishedSymbols: Boolean
        ): [UUID!]!
      }

      extend type Symbol {
        """
        The fully resolved symbol content as JSON. Nested symbol references are
        inlined recursively. \`publishedSymbols\` applies in draft mode only and
        inlines published symbol content instead. Only computed when requested.
        """
        resolvedDocument(
          at: Datetime
          variantId: UUID
          publishedSymbols: Boolean
        ): JSON

        """
        Document IDs of every symbol embedded transitively in this symbol's
        resolved content. Tag-equivalent of PageNode.inlinedSymbolIds.
        """
        inlinedSymbolIds(
          at: Datetime
          variantId: UUID
          publishedSymbols: Boolean
        ): [UUID!]!
      }

      extend type PublishedTree {
        """
        Resolved document content for the published row. Returns null for
        folder rows (no document_id). \`publishedSymbols\` applies in draft mode
        only (\`variantId\` given) and inlines published symbol content instead.
        """
        resolvedDocument(
          at: Datetime
          variantId: UUID
          publishedSymbols: Boolean
        ): JSON

        """
        Document IDs of every symbol embedded transitively in this row's
        resolved content. Empty for folder rows.
        """
        inlinedSymbolIds(
          at: Datetime
          variantId: UUID
          publishedSymbols: Boolean
        ): [UUID!]!
      }
    `,
    objects: {
      Query: {
        plans: {
          resolvePublishedPage: resolveBySlugPath(
            publishedTreeResource,
            'resolvePublishedPage',
            'app_public.resolve_published_path',
          ),
          resolvePage: resolveBySlugPath(
            documentTreeResource,
            'resolvePage',
            'app_public.resolve_tree_path',
          ),
          resolvePublishedSymbol: resolveBySlugPath(
            symbolTreeResource,
            'resolvePublishedSymbol',
            'app_public.resolve_symbol_path',
          ),
          resolveSymbol: resolveBySlugPath(
            symbolTreeResource,
            'resolveSymbol',
            'app_public.resolve_symbol_path',
          ),
        },
      },
      Document: { plans: documentPlans },
      PageNode: { plans: treePlans },
      Symbol: { plans: treePlans },
      PublishedTree: { plans: treePlans },
    },
  }
}, 'ResolveDocumentPlugin')
