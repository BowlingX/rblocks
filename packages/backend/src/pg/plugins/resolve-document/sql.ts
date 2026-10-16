import type { StaticDocument } from '@rblocks/core/cms/static'
import type { PgClient } from 'postgraphile/@dataplan/pg'

import {
  collectSymbolRefs,
  inlineSymbols,
} from '@rblocks/core/cms/static/serialize.js'

import { serializeFromBinary } from '#lib/serialize.js'

import type { VariantStrategy } from './strategy.js'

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

const DRAFT_COLUMNS = `v.current_content,
  case when v.current_content is null then v.data end as data,
  case when v.current_content is null then v.published_data end as published_data`

const SKIP_TRASHED = `where not exists (
  select from app_public.document t where t.id = d.id and t.deleted_at is not null
)`

async function loadVariantsForDocs(
  client: PgClient,
  docIds: string[],
  strategy: VariantStrategy,
  skipTrashed = false,
) {
  if (docIds.length === 0) return []
  const { rows } = await client.query<ResolvedVariantRow>({
    text: `select v.document_id, ${strategy.published ? 'v.published_data' : DRAFT_COLUMNS}
           from jsonb_populate_record(null::app_public.document_variant_context, $2::jsonb) as c,
             unnest($1::uuid[]) as d(id)
           cross join lateral app_private.document_variant_pick(d.id, ${strategy.published}, c.at, c.variants) as v
           ${skipTrashed ? SKIP_TRASHED : ''}`,
    values: [docIds, JSON.stringify(strategy.context)],
  })
  return rows
}

function rowToStaticDoc(row: ResolvedVariantRow, strategy: VariantStrategy) {
  if (strategy.published) {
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
    const rows = await loadVariantsForDocs(
      client,
      queue,
      strategy,
      !strategy.published,
    )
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
    ? { ...strategy, published: true, publishedSymbols: false }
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
