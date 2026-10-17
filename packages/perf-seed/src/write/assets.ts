import { getStorage } from '@rblocks/backend/lib/storage'
import { pool } from '@rblocks/backend/pg/pool'
import { type AssetMimeType, ASSET_MIME_TYPES } from '@rblocks/core/cms/assets'
import { chunk } from 'es-toolkit'

import type { ActorAt } from '#actors.js'
import type { Api } from '#api.js'
import type { PlannedAsset, PlannedAssetFolder } from '#plan/assets.js'

import { addAssetFolder } from '#bootstrap/originals.js'
import { asActor, type SeedActor } from '#db.js'

const BATCH = 200
const COPY_CONCURRENCY = 16

interface Original {
  id: string
  storage_key: string
  category: string
  content_type: AssetMimeType
}

interface Clone extends PlannedAsset {
  folderId: string
  key: string
  etag: string | null
  sourceId: string
  filename: string
}

async function createFolders(
  api: Api,
  actorAt: ActorAt,
  folders: readonly PlannedAssetFolder[],
) {
  const ids = new Map<string, string>()
  for (const [index, folder] of folders.entries()) {
    const id = await addAssetFolder(api, actorAt(index), {
      slug: folder.slug,
      name: folder.name,
      parentId: folder.parentKey ? ids.get(folder.parentKey)! : null,
      orderIndex: folder.orderKey,
    })
    ids.set(folder.key, id)
  }
  return ids
}

async function copy(
  asset: PlannedAsset,
  original: Original,
  folderId: string,
): Promise<Clone> {
  const { extension } = ASSET_MIME_TYPES[original.content_type]
  const key = `seed/${asset.id}.${extension}`
  const { etag } = await getStorage().copyObject(original.storage_key, key)
  return {
    ...asset,
    folderId,
    key,
    etag,
    sourceId: original.id,
    filename: `${asset.slug}.${extension}`,
  }
}

/** Rows as a finished upload leaves them, then flipped to ready so the upload is audited like one. */
async function insertClones(actor: SeedActor, clones: readonly Clone[]) {
  const rows = JSON.stringify(clones)
  await asActor(actor, async (client) => {
    await client.query(
      `insert into app_public.asset
         (id, state, category, storage_key, content_type, original_filename, size_bytes, etag,
          width, height, exif, thumbhash, sha256, alt_text, tags, custom_metadata,
          classification_status, created_by, updated_by)
       select c.id, 'processing', s.category, c.key, s.content_type, c.filename, s.size_bytes, c.etag,
              s.width, s.height, s.exif, s.thumbhash, s.sha256, c.alt, c.tags, s.custom_metadata,
              'skipped', app_public.current_user_id(), app_public.current_user_id()
       from jsonb_to_recordset($1::jsonb)
         as c(id uuid, "sourceId" uuid, key text, etag text, filename text, alt text, tags text[])
       join app_public.asset s on s.id = c."sourceId"`,
      [rows],
    )
    await client.query(
      `select app_private.add_tree_node_with_id_impl(
         'app_public.asset_tree', c."nodeId", c."folderId", c.slug, c.id, c."orderKey",
         'asset', c.name, 'asset_id', 'asset_write')
       from jsonb_to_recordset($1::jsonb)
         as c(id uuid, "nodeId" uuid, "folderId" uuid, slug text, name text, "orderKey" text)`,
      [rows],
    )
    await client.query(
      `update app_public.asset set state = 'ready' where id = any($1::uuid[])`,
      [clones.map((clone) => clone.id)],
    )
  })
}

async function loadOriginals(ids: readonly string[]) {
  const { rows } = await pool.query<Original>(
    `select id, storage_key, category, content_type from app_public.asset
     where id = any($1::uuid[]) order by array_position($1::uuid[], id)`,
    [ids],
  )
  return rows
}

/**
 * The asset library: folders through the API, then thousands of assets copying the originals'
 * objects server-side. No endpoint clones an asset, so those rows are written as a finished upload would.
 * Returns the ids of every image, originals included.
 */
export async function cloneAssets(
  api: Api,
  actorAt: ActorAt,
  originalIds: readonly string[],
  plan: {
    folders: readonly PlannedAssetFolder[]
    assets: readonly PlannedAsset[]
  },
) {
  const folderIds = await createFolders(api, actorAt, plan.folders)
  const originals = await loadOriginals(originalIds)
  for (const [index, batch] of chunk(plan.assets, BATCH).entries()) {
    const clones: Clone[] = []
    for (const group of chunk(batch, COPY_CONCURRENCY)) {
      clones.push(
        ...(await Promise.all(
          group.map((asset) =>
            copy(
              asset,
              originals[asset.source]!,
              folderIds.get(asset.folderKey)!,
            ),
          ),
        )),
      )
    }
    await insertClones(actorAt(index), clones)
  }
  const imageSources = new Set(
    originals
      .filter((original) => original.category === 'image')
      .map((original) => original.id),
  )
  return [
    ...imageSources,
    ...plan.assets
      .filter((asset) => imageSources.has(originals[asset.source]!.id))
      .map((asset) => asset.id),
  ]
}
