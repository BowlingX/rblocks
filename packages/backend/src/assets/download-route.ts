import type { Hono } from 'hono'

import { isUuid } from '@rblocks/core/utils/uuid'

import type { WithAppPgClient } from '#pg/with-app-pg-client.js'

import { getStorage, isStorageConfigured } from '#lib/storage/index.js'
import { servicePgSettings } from '#pg/pg-settings.js'

interface AssetDownloadInfo {
  storage_key: string
  content_type: string
  original_filename: string
  size_bytes: string | null
  etag: string | null
}

const DOWNLOAD_CACHE_CONTROL = 'public, max-age=3600'

function contentDisposition(filename: string): string {
  const ascii = filename.replaceAll(/[^ -~]/gu, '_').replaceAll(/["\\]/gu, '_')
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`
}

function resolveRange(
  header: string | undefined,
  size: number,
): { start: number; endInclusive: number } | 'unsatisfiable' | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/iu)
  if (!match || (match[1] === '' && match[2] === '')) return null
  if (match[1] === '') {
    const suffix = Number(match[2])
    if (suffix === 0) return 'unsatisfiable'
    return { start: Math.max(size - suffix, 0), endInclusive: size - 1 }
  }
  const start = Number(match[1])
  if (start >= size) return 'unsatisfiable'
  const endInclusive =
    match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1)
  return endInclusive < start ? null : { start, endInclusive }
}

async function fetchDownloadInfo(
  withAppPgClient: WithAppPgClient,
  id: string,
): Promise<AssetDownloadInfo | null> {
  const { rows } = await withAppPgClient(servicePgSettings(), (client) =>
    client.query<AssetDownloadInfo>({
      text: `select storage_key, content_type, original_filename, size_bytes, etag
             from app_private.get_asset_download_info($1)`,
      values: [id],
    }),
  )
  return rows[0] ?? null
}

type RangePlan =
  | { kind: 'full' }
  | { kind: 'unsatisfiable'; size: number }
  | { kind: 'partial'; start: number; endInclusive: number; size: number }

function resolveRangePlan(
  rangeHeader: string | undefined,
  ifRange: string | undefined,
  info: AssetDownloadInfo,
): RangePlan {
  if (info.size_bytes == null) return { kind: 'full' }
  if (ifRange !== undefined && ifRange !== info.etag) return { kind: 'full' }
  const size = Number(info.size_bytes)
  const range = resolveRange(rangeHeader, size)
  if (range === 'unsatisfiable') return { kind: 'unsatisfiable', size }
  if (range === null) return { kind: 'full' }
  return { kind: 'partial', ...range, size }
}

function notModifiedResponse(
  ifNoneMatch: string | undefined,
  info: AssetDownloadInfo,
): { etag: string; 'cache-control': string } | null {
  if (!info.etag || ifNoneMatch !== info.etag) return null
  return { etag: info.etag, 'cache-control': DOWNLOAD_CACHE_CONTROL }
}

function streamResponse(
  plan: RangePlan,
  info: AssetDownloadInfo,
  body: ReadableStream | null,
): Response {
  const headers = new Headers({
    'content-type': info.content_type,
    'content-disposition': contentDisposition(info.original_filename),
    'cache-control': DOWNLOAD_CACHE_CONTROL,
    'accept-ranges': 'bytes',
  })
  if (info.etag) headers.set('etag', info.etag)

  if (plan.kind === 'partial') {
    headers.set(
      'content-range',
      `bytes ${plan.start}-${plan.endInclusive}/${plan.size}`,
    )
    headers.set('content-length', String(plan.endInclusive - plan.start + 1))
    return new Response(body, { status: 206, headers })
  }

  if (info.size_bytes != null) headers.set('content-length', info.size_bytes)
  return new Response(body, { status: 200, headers })
}

export function registerAssetDownloadRoute(
  app: Hono,
  withAppPgClient: WithAppPgClient,
) {
  app.get('/api/assets/:id/download', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.text('Bad Request', 400)
    if (!isStorageConfigured()) return c.text('Not Found', 404)

    const info = await fetchDownloadInfo(withAppPgClient, id)
    if (!info) return c.text('Not Found', 404)

    const notModified = notModifiedResponse(c.req.header('if-none-match'), info)
    if (notModified) return c.body(null, 304, notModified)

    const plan = resolveRangePlan(
      c.req.header('range'),
      c.req.header('if-range'),
      info,
    )
    if (plan.kind === 'unsatisfiable') {
      return c.text('Range Not Satisfiable', 416, {
        'content-range': `bytes */${plan.size}`,
      })
    }

    const object = await getStorage().getObjectStream(
      info.storage_key,
      plan.kind === 'partial'
        ? { start: plan.start, endInclusive: plan.endInclusive }
        : undefined,
    )
    if (!object) return c.text('Not Found', 404)

    return streamResponse(plan, info, object.body)
  })
}
