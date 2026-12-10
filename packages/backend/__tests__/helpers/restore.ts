import type { PoolClient } from 'pg'

import { currentDraftId } from './publish.js'
import {
  addTreeFolder,
  addTreeNode,
  createDocumentWithContent,
} from './tree.js'

interface OrphanRow {
  node_id: string
  document_id: string | null
  parent_node_id: string | null
  tree: string
  node_type: string
  last_known_name: string | null
  last_known_slug_path: string | null
  was_published: boolean
  source_kind: string
  deleted_by: string | null
  deleted_at: string | null
  is_live: boolean
}

export async function orphanRows(
  client: PoolClient,
  nodeIds: string[],
  trees: string[] | null = null,
) {
  const { rows } = await client.query<OrphanRow>(
    `select o.*, app_public.orphaned_document_is_live(o) as is_live
     from app_public.orphaned_documents($2::app_public.tree_kind[]) o
     where o.node_id = any($1::uuid[])`,
    [nodeIds, trees],
  )
  return rows
}

interface OpRow {
  operation: string
  status: string
  payload: Record<string, unknown>
}

interface MadeNode {
  documentId: string
  nodeId: string
}

interface LeafOptions {
  name?: string
  parentId?: string | null
  orderIndex?: string
}

async function makeNode(
  client: PoolClient,
  sql: string,
  slug: string,
  { name = '', parentId = null, orderIndex = 'a0' }: LeafOptions = {},
): Promise<MadeNode> {
  const documentId = await createDocumentWithContent(client, slug)
  const { rows } = await client.query<{ id: string }>(sql, [
    slug,
    documentId,
    name,
    parentId,
    orderIndex,
  ])
  return { documentId, nodeId: rows[0]!.id }
}

export const makePage = (
  client: PoolClient,
  slug: string,
  name = '',
  parentId: string | null = null,
) =>
  makeNode(
    client,
    `select id from app_public.add_tree_node($4, $1, $2, $5, $3, null, 'document')`,
    slug,
    { name, parentId },
  )

export const makeSymbol = (
  client: PoolClient,
  slug: string,
  options?: LeafOptions,
) =>
  makeNode(
    client,
    `select id from app_public.add_symbol_node($4, $1, 'symbol', $2, $5, $3)`,
    slug,
    options,
  )

export const makeTemplate = (
  client: PoolClient,
  slug: string,
  options?: LeafOptions,
) =>
  makeNode(
    client,
    `select id from app_public.add_template_node($4, $1, 'template', $2, $5, $3)`,
    slug,
    options,
  )

export async function draftCount(client: PoolClient) {
  const { rows } = await client.query<{ count: number }>(
    `select count(*)::int as count from app_public.publish where status = 'draft'`,
  )
  return rows[0]!.count
}

const CONTENT_TREES = {
  document: {
    remove: 'delete_tree_node',
    restore: 'restore_deleted_tree_node',
    purge: 'purge_deleted_tree_node',
    empty: 'empty_document_trash',
  },
  symbol: {
    remove: 'delete_symbol_node',
    restore: 'restore_deleted_symbol_node',
    purge: 'purge_deleted_symbol_node',
    empty: 'empty_symbol_trash',
  },
  template: {
    remove: 'delete_template_node',
    restore: 'restore_deleted_template_node',
    purge: 'purge_deleted_template_node',
    empty: 'empty_template_trash',
  },
} as const

export type ContentTree = keyof typeof CONTENT_TREES

export async function deleteContentNode(
  client: PoolClient,
  tree: ContentTree,
  nodeId: string,
) {
  await client.query(`select app_public.${CONTENT_TREES[tree].remove}($1)`, [
    nodeId,
  ])
}

export const deleteTreeNode = (client: PoolClient, nodeId: string) =>
  deleteContentNode(client, 'document', nodeId)

export async function restoreContentNode(
  client: PoolClient,
  tree: ContentTree,
  nodeId: string,
) {
  await client.query(`select app_public.${CONTENT_TREES[tree].restore}($1)`, [
    nodeId,
  ])
}

/** Deletes a trashed node permanently; resolves to the number of documents removed. */
export async function purgeContentNode(
  client: PoolClient,
  tree: ContentTree,
  nodeId: string,
) {
  const { rows } = await client.query<{ purged: number }>(
    `select app_public.${CONTENT_TREES[tree].purge}($1) as purged`,
    [nodeId],
  )
  return rows[0]!.purged
}

export async function emptyContentTrash(client: PoolClient, tree: ContentTree) {
  const { rows } = await client.query<{ purged: number }>(
    `select app_public.${CONTENT_TREES[tree].empty}() as purged`,
  )
  return rows[0]!.purged
}

export async function existingDocuments(client: PoolClient, ids: string[]) {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.document where id = any($1::uuid[])`,
    [ids],
  )
  return rows.map((row) => row.id)
}

export async function orphanWithMissingParent(client: PoolClient) {
  const folder = await addTreeFolder(client, null, 'Section')
  const child = await addTreeNode(client, folder.id, 'child')
  await deleteTreeNode(client, child.id)
  await deleteTreeNode(client, folder.id)
  return child
}

export async function getDeletedAt(client: PoolClient, documentId: string) {
  const { rows } = await client.query<{ deleted_at: string | null }>(
    `select deleted_at from app_public.document where id = $1`,
    [documentId],
  )
  return rows[0]?.deleted_at ?? null
}

export async function nodeOps(
  client: PoolClient,
  nodeId: string,
): Promise<OpRow[]> {
  const publishId = await currentDraftId(client)
  const { rows } = await client.query<OpRow>(
    `select operation, status, payload
     from app_public.publish_operation
     where publish_id = $1 and target_id = $2
     order by created_at`,
    [publishId, nodeId],
  )
  return rows
}

export async function treeRow(client: PoolClient, table: string, id: string) {
  const { rows } = await client.query(
    `select id, slug, name, document_id, node_type, parent_id from app_public.${table} where id = $1`,
    [id],
  )
  return rows[0] ?? null
}

export async function applyPendingTreeOps(client: PoolClient) {
  const publishId = await currentDraftId(client)
  await client.query(
    `select app_private.apply_tree_op(id)
     from app_private.list_pending_publish_ops($1)
     where operation <> 'publish_content'`,
    [publishId],
  )
}

export async function publishedRow(client: PoolClient, id: string) {
  const { rows } = await client.query(
    `select id from app_public.published_tree where id = $1`,
    [id],
  )
  return rows[0] ?? null
}

export async function publishedData(client: PoolClient, variantId: string) {
  const { rows } = await client.query<{ published_data: unknown }>(
    `select published_data from app_public.document_variant where id = $1`,
    [variantId],
  )
  return rows[0]?.published_data ?? null
}
