import type { PoolClient, QueryResultRow } from 'pg'

import { config } from '#config.js'

export interface TreeNodeRow extends QueryResultRow {
  id: string
  parent_id: string | null
  document_id: string | null
  slug: string
  slug_path: string | null
  path: string
  order_index: string
  name: string
  type: string | null
  node_type: string
}

async function querySingle<T extends QueryResultRow>(
  client: PoolClient,
  sql: string,
  params?: unknown[],
): Promise<T> {
  const { rows } = await client.query<T>(sql, params)
  return rows[0]!
}

export async function createDocumentWithContent(
  client: PoolClient,
  data: Buffer | string = '',
): Promise<string> {
  const documentId = (
    await client.query<{ id: string }>(`select uuidv7() as id`)
  ).rows[0]!.id
  const buf = typeof data === 'string' ? Buffer.from(data) : data
  await client.query(
    `select app_public.create_document_with_content($1::uuid, $2::bytea)`,
    [documentId, buf],
  )
  return documentId
}

export interface DefaultVariantCache {
  content?: unknown
  metadata?: unknown
  symbolRefs?: string[]
  hash?: string
}

export async function primeDefaultVariantCache(
  client: PoolClient,
  documentId: string,
  cache: DefaultVariantCache = {},
): Promise<void> {
  await client.query(
    `update app_public.document_variant
     set current_content = $1::jsonb,
         current_metadata = $2::jsonb,
         content_hash = $3
     where id = app_private.baseline_variant_id($4)`,
    [
      JSON.stringify(cache.content ?? { root: [] }),
      JSON.stringify(cache.metadata ?? {}),
      cache.hash ?? `hash-${documentId}`,
      documentId,
    ],
  )
  const symbolRefs = cache.symbolRefs ?? []
  if (symbolRefs.length === 0) return
  await client.query(
    `select app_private.sync_variant_refs(
       app_private.baseline_variant_id($1),
       array_fill('symbol'::app_public.reference_kind, array[$2::int]),
       $3::uuid[]
     )`,
    [documentId, symbolRefs.length, symbolRefs],
  )
}

export async function createSyncedVariant(
  client: PoolClient,
  documentId: string,
  displayName: string,
) {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.create_document_variant($1, $2)`,
    [documentId, displayName],
  )
  const variantId = rows[0]!.id
  await client.query(
    `update app_public.document_variant
     set current_content = '{"root":[]}', current_metadata = '{}', content_hash = $2
     where id = $1`,
    [variantId, `hash-${variantId}`],
  )
  return variantId
}

/** A document row without variants; only the owner may insert one directly. */
export async function insertBareDocument(client: PoolClient) {
  await client.query('set local role rblocks_backend_owner')
  const { id } = await querySingle<{ id: string }>(
    client,
    `insert into app_public.document default values returning id`,
  )
  await client.query(`select set_config('role', $1, true)`, [
    config.DB_ROLE_USER,
  ])
  return id
}

async function createDocument(client: PoolClient): Promise<string> {
  return createDocumentWithContent(client)
}

export async function addTreeNode(
  client: PoolClient,
  parentId: string | null,
  slug: string,
  orderIndex?: string,
  documentId?: string,
): Promise<TreeNodeRow> {
  return querySingle<TreeNodeRow>(
    client,
    `select * from app_public.add_tree_node($1, $2, $3, $4, '', null, 'document')`,
    [
      parentId,
      slug,
      documentId ?? (await createDocument(client)),
      orderIndex ?? null,
    ],
  )
}

export async function addSyncedTreeNode(
  client: PoolClient,
  parentId: string | null,
  slug: string,
) {
  const documentId = await createDocumentWithContent(client)
  await primeDefaultVariantCache(client, documentId)
  return addTreeNode(client, parentId, slug, undefined, documentId)
}

export async function addSyncedSymbol(
  client: PoolClient,
  name: string,
  slug: string,
) {
  const symbol = await querySingle<{ id: string; document_id: string }>(
    client,
    `select id, document_id from app_public.create_symbol_with_document(uuidv7(), 'data'::bytea, $1, $2)`,
    [name, slug],
  )
  await primeDefaultVariantCache(client, symbol.document_id, {
    metadata: { name, type: 'symbol' },
    hash: slug,
  })
  return symbol
}

export function addTreeFolder(
  client: PoolClient,
  parentId: string | null,
  name: string,
  orderIndex?: string,
): Promise<TreeNodeRow> {
  return querySingle<TreeNodeRow>(
    client,
    `select * from app_public.add_tree_node($1, null, null, $2, $3, null, 'folder')`,
    [parentId, orderIndex ?? null, name],
  )
}

export async function addTypedTreeFolder(
  client: PoolClient,
  addNodeFn: 'add_symbol_node' | 'add_template_node',
  slug: string,
  parentId: string | null = null,
) {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.${addNodeFn}($1, $2, 'folder', null, null, $2)`,
    [parentId, slug],
  )
  return rows[0]!.id
}

export interface MoveScenario {
  a: TreeNodeRow
  b: TreeNodeRow
  child: TreeNodeRow
}

export async function setupTwoRootsWithChild(
  client: PoolClient,
): Promise<MoveScenario> {
  const a = await addTreeNode(client, null, 'a')
  const b = await addTreeNode(client, null, 'b')
  const child = await addTreeNode(client, a.id, 'child')
  return { a, b, child }
}

export async function fetchSubtreeSlugs(
  client: PoolClient,
  rootId: string | null,
): Promise<string[]> {
  const { rows } = await client.query<{ slug: string }>(
    `select * from app_public.fetch_subtree($1)`,
    [rootId],
  )
  return rows.map((r) => r.slug)
}

export function moveTreeNode(
  client: PoolClient,
  nodeId: string,
  newParentId: string | null,
): Promise<TreeNodeRow> {
  return querySingle<TreeNodeRow>(
    client,
    `select * from app_public.move_tree_node($1, $2)`,
    [nodeId, newParentId],
  )
}

export async function readAuditEntries<T = Record<string, unknown>>(
  client: PoolClient,
  sql: string,
  params: unknown[],
): Promise<T[]> {
  await client.query('RESET role')
  const { rows } = await client.query(sql, params)
  return rows as T[]
}
