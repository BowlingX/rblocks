import type { PoolClient } from 'pg'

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
}

export async function orphanRows(
  client: PoolClient,
  nodeIds: string[],
  trees: string[] | null = null,
) {
  const { rows } = await client.query<OrphanRow>(
    `select * from app_public.orphaned_documents($2::app_public.tree_kind[])
     where node_id = any($1::uuid[])`,
    [nodeIds, trees],
  )
  return rows
}
