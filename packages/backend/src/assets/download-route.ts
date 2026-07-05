import type { Hono } from 'hono'

import { z } from 'zod'

import { config } from '#config.js'
import { getStorage, isStorageConfigured } from '#lib/storage/index.js'
import { pool } from '#pg/pool.js'

interface AssetDownloadInfo {
  storage_key: string
  content_type: string
  original_filename: string
  size_bytes: string | null
  etag: string | null
}

const UUID_SCHEMA = z.uuid()

const DOWNLOAD_CACHE_CONTROL = 'public, max-age=3600'

function contentDisposition(filename: string): string {
  const ascii = filename.replaceAll(/[^ -~]/gu, '_').replaceAll(/["\\]/gu, '_')
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`
}

async function fetchDownloadInfo(
  id: string,
): Promise<AssetDownloadInfo | null> {
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query({
      text: 'select set_config($1, $2, true)',
      values: ['role', config.DB_ROLE_USER],
    })
    const { rows } = await client.query<AssetDownloadInfo>({
      text: `select storage_key, content_type, original_filename, size_bytes, etag
             from app_private.get_asset_download_info($1)`,
      values: [id],
    })
    await client.query('commit')
    return rows[0] ?? null
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export function registerAssetDownloadRoute(app: Hono) {
  app.get('/api/assets/:id/download', async (c) => {
    const id = c.req.param('id')
    if (!UUID_SCHEMA.safeParse(id).success) return c.text('Bad Request', 400)
    if (!isStorageConfigured()) return c.text('Not Found', 404)

    const info = await fetchDownloadInfo(id)
    if (!info) return c.text('Not Found', 404)

    if (info.etag && c.req.header('if-none-match') === info.etag) {
      return c.body(null, 304, {
        etag: info.etag,
        'cache-control': DOWNLOAD_CACHE_CONTROL,
      })
    }

    const object = await getStorage().getObjectStream(info.storage_key)
    if (!object) return c.text('Not Found', 404)

    const headers = new Headers({
      'content-type': info.content_type,
      'content-disposition': contentDisposition(info.original_filename),
      'cache-control': DOWNLOAD_CACHE_CONTROL,
    })
    if (info.size_bytes != null) headers.set('content-length', info.size_bytes)
    if (info.etag) headers.set('etag', info.etag)

    return new Response(object.body, { status: 200, headers })
  })
}
