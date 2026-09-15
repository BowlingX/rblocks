import type { StaticDocument } from '@rblocks/core/cms/static'
import type { PgClient } from 'postgraphile/@dataplan/pg'

import {
  collectSymbolRefs,
  inlineSymbols,
} from '@rblocks/core/cms/static/serialize.js'

import { serializeFromBinary } from '#lib/serialize.js'

import { isDraft, type VariantStrategy } from './strategy.js'

interface ResolvedVariantRow {
  document_id: string
  data?: Buffer | null
  current_content?: unknown
  published_data?: unknown
}

export interface ResolvedDocumentJson {
  root: StaticDocument['root']
  inlinedSymbolIds: string[]
}

export async function resolvePathId(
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
) {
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

function rowToStaticDoc(row: ResolvedVariantRow, strategy: VariantStrategy) {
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
) {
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

export async function resolveDocumentJson(
  client: PgClient,
  documentId: string,
  strategy: VariantStrategy,
) {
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
