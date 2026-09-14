import type { PoolClient } from 'pg'

export async function addAssetFolder(
  client: PoolClient,
  slug: string,
  options: { parentId?: string | null; orderIndex?: string } = {},
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.add_asset_node($1, $2, 'folder', null, $3, $2)`,
    [options.parentId ?? null, slug, options.orderIndex ?? 'a0'],
  )
  return rows[0]!.id
}

export async function addAssetNode(
  client: PoolClient,
  options: {
    parentId?: string | null
    slug: string
    assetId: string
    name?: string
    orderIndex?: string
  },
): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    `select id from app_public.add_asset_node($1, $2, 'asset', $3, $4, $5)`,
    [
      options.parentId ?? null,
      options.slug,
      options.assetId,
      options.orderIndex ?? 'a0',
      options.name ?? options.slug,
    ],
  )
  return rows[0]!.id
}
