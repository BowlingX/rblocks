import type { PoolClient } from 'pg'

import { randomBytes } from 'node:crypto'

import { withOwner } from './pg-session.js'
import {
  addTreeFolder,
  createDocumentWithContent,
  primeDefaultVariantCache,
} from './tree.js'

interface PageSpec {
  key: string
  parent?: string
  folder?: boolean
  type?: string
  meta?: Record<string, unknown>
}

export interface SeededNode {
  /** Null for folders. */
  id: string | null
  nodeId: string
  slugPath: string | null
}

async function seedNode(
  client: PoolClient,
  spec: PageSpec,
  parentId: string,
  order: string,
  token: string,
): Promise<SeededNode> {
  const slug = `${spec.key}-${token}`
  if (spec.folder) {
    const folder = await addTreeFolder(client, parentId, slug, order)
    return { id: null, nodeId: folder.id, slugPath: null }
  }
  const type = spec.type ?? 'page'
  const documentId = await createDocumentWithContent(client)
  await primeDefaultVariantCache(client, documentId, {
    metadata: { type, fields: spec.meta ?? {} },
  })
  const { rows } = await client.query<{ id: string; slug_path: string }>(
    `select id, slug_path from app_public.add_tree_node($1, $2, $3, $4, $5, $6, 'document')`,
    [parentId, slug, documentId, order, spec.key, type],
  )
  return { id: documentId, nodeId: rows[0]!.id, slugPath: rows[0]!.slug_path }
}

/** Adds pages and folders in order below a fresh top-level folder `root`; slugs are `<key>-<token>`, so committed pages of other tests never collide. */
export async function seedPages(
  client: PoolClient,
  specs: readonly PageSpec[],
) {
  const token = randomBytes(4).toString('hex')
  const root = await addTreeFolder(client, null, `root-${token}`)
  const nodes = new Map<string, SeededNode>([
    ['root', { id: null, nodeId: root.id, slugPath: null }],
  ])
  for (const [index, spec] of specs.entries()) {
    const parentId = nodes.get(spec.parent ?? 'root')!.nodeId
    const order = `a${index.toString().padStart(2, '0')}`
    // oxlint-disable-next-line no-await-in-loop
    nodes.set(spec.key, await seedNode(client, spec, parentId, order, token))
  }
  return nodes
}

/** Mirrors the seeded nodes into the live tree and publishes every variant of their documents with its draft. */
export async function publishSeeded(
  client: PoolClient,
  nodes: ReadonlyMap<string, SeededNode>,
) {
  const all = [...nodes.values()]
  await withOwner(client, async () => {
    await client.query(
      `insert into app_public.published_tree (id, parent_id, document_id, path, slug, slug_path, order_index, sort_path, name, type, node_type)
       select id, parent_id, document_id, path, slug, slug_path, order_index, sort_path, name, type, node_type
       from app_public.document_tree
       where id = any ($1::uuid[])`,
      [all.map((node) => node.nodeId)],
    )
    await client.query(
      `update app_public.document_variant
       set status = 'published', published_at = now(),
           published_data = current_content, published_metadata = current_metadata
       where document_id = any ($1::uuid[])`,
      [documentIds(nodes)],
    )
  })
}

export const documentIds = (nodes: ReadonlyMap<string, SeededNode>) =>
  [...nodes.values()].flatMap((node) => node.id ?? [])

const scoped = (ids: readonly string[], filter?: Record<string, unknown>) =>
  JSON.stringify({ $id: { in: ids }, ...filter })

export interface ItemsRead {
  published?: boolean
  at?: Date | null
  variants?: string[] | null
  filter?: Record<string, unknown>
  sort?: string | null
  desc?: boolean
  after?: string | null
  first?: number | null
  offset?: number | null
  fields?: string[] | null
}

interface ItemRow {
  id: string
  type: string | null
  name: string
  slug_path: string
  tree_path: string[]
  parent_id: string | null
  status: string
  data: Record<string, unknown> | null
}

/** `document_items` over the documents `ids` only, so pages other tests commit stay out. */
export async function readDocuments(
  client: PoolClient,
  ids: readonly string[],
  read: ItemsRead = {},
) {
  const { rows } = await client.query<ItemRow>(
    `select * from app_public.document_items(
       $1, row($2::timestamptz, $3::uuid[])::app_public.document_variant_context,
       $4::jsonb, $5, $6, $7, $8, $9, $10)`,
    [
      read.published ?? true,
      read.at ?? null,
      read.variants ?? null,
      scoped(ids, read.filter),
      read.sort ?? null,
      read.desc ?? false,
      read.after ?? null,
      read.first ?? null,
      read.offset ?? null,
      read.fields ?? null,
    ],
  )
  return rows
}

export async function countDocuments(
  client: PoolClient,
  ids: readonly string[],
  read: Pick<ItemsRead, 'published' | 'filter'> & { cap?: number },
) {
  const { rows } = await client.query<{ count: number }>(
    `select app_public.document_items_count($1, null, $2::jsonb, $3) as count`,
    [read.published ?? true, scoped(ids, read.filter), read.cap ?? null],
  )
  return rows[0]!.count
}
