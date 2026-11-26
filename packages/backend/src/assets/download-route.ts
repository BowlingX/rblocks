import type { Context, Hono } from 'hono'

import {
  type Anchor,
  assetExtensionForMime,
  DOWNLOAD_ORIGINAL_PARAM,
  format,
  type ImgproxyFormat,
  quality,
  resize,
} from '@rblocks/core/cms/assets'
import { isUuid } from '@rblocks/core/utils/uuid'

import type { WithAppPgClient } from '#pg/with-app-pg-client.js'

import { config } from '#config.js'
import { isReadyImage } from '#lib/assets/delivery.js'
import { isImgproxyConfigured, renditionSigner } from '#lib/assets/imgproxy.js'
import { relayImgproxy } from '#lib/assets/relay.js'
import { getStorage, isStorageConfigured } from '#lib/storage/index.js'
import { servicePgSettings } from '#pg/pg-settings.js'

import {
  credentialLookup,
  type CredentialSource,
  lookupFailureResponse,
} from './session-lookup.js'

interface StoredFileInfo {
  storage_key: string
  content_type: string
  original_filename: string
  size_bytes: string | null
  etag: string | null
}

interface AssetDownloadInfo extends StoredFileInfo {
  watermark: boolean
  watermark_position: Anchor | null
  category: string
  state: string
}

const DOWNLOAD_CACHE_CONTROL = 'public, max-age=3600'
// Watermarking an image swaps the body under an unchanged URL, so images revalidate by ETag.
const IMAGE_CACHE_CONTROL = 'public, no-cache'
const ORIGINAL_CACHE_CONTROL = 'private, no-store'
const MARKED_CACHE_CONTROL = 'public, max-age=300'

const DOWNLOAD_INFO_SQL = `select storage_key, content_type, original_filename, size_bytes, etag,
                                  watermark, watermark_position, category, state
                           from app_private.get_asset_download_info($1, $2)`

const VERSION_DOWNLOAD_INFO_SQL = `select storage_key, content_type, original_filename, size_bytes, etag
                                   from app_private.get_asset_version_download_info($1, $2)`

function contentDisposition(filename: string): string {
  const ascii = filename.replaceAll(/[^ -~]/gu, '_').replaceAll(/["\\]/gu, '_')
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`
}

interface ByteRange {
  start: number
  endInclusive: number
}

function suffixRange(
  suffix: number,
  size: number,
): ByteRange | 'unsatisfiable' {
  if (suffix === 0 || size === 0) return 'unsatisfiable'
  return { start: Math.max(size - suffix, 0), endInclusive: size - 1 }
}

function resolveRange(
  header: string | undefined,
  size: number,
): ByteRange | 'unsatisfiable' | null {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/iu)
  if (!match || (match[1] === '' && match[2] === '')) return null
  if (match[1] === '') return suffixRange(Number(match[2]), size)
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
      text: DOWNLOAD_INFO_SQL,
      values: [id, false],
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
  info: StoredFileInfo,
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
  info: StoredFileInfo,
  cacheControl: string,
): { etag: string; 'cache-control': string } | null {
  if (!info.etag || ifNoneMatch !== info.etag) return null
  return { etag: info.etag, 'cache-control': cacheControl }
}

function streamResponse(
  plan: RangePlan,
  info: StoredFileInfo,
  body: ReadableStream | null,
  cacheControl: string,
): Response {
  const headers = new Headers({
    'content-type': info.content_type,
    'content-disposition': contentDisposition(info.original_filename),
    'cache-control': cacheControl,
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

async function streamOriginal(
  c: Context,
  info: StoredFileInfo,
  cacheControl: string,
) {
  const notModified = notModifiedResponse(
    c.req.header('if-none-match'),
    info,
    cacheControl,
  )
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

  const object = await getStorage().getObjectStream(info.storage_key, {
    range:
      plan.kind === 'partial'
        ? { start: plan.start, endInclusive: plan.endInclusive }
        : undefined,
  })
  if (!object) return c.text('Not Found', 404)

  return streamResponse(plan, info, object.body, cacheControl)
}

function rasterFormatOf(contentType: string) {
  const extension = assetExtensionForMime(contentType)
  return extension && extension !== 'svg'
    ? (extension as ImgproxyFormat)
    : 'png'
}

function relayMarked(c: Context, info: AssetDownloadInfo) {
  const noStore = { 'cache-control': 'no-store' }
  if (!isReadyImage(info.state, info.category)) {
    return c.text('Conflict', 409, noStore)
  }
  const size = config.ASSET_DOWNLOAD_MAX_SIZE
  const target = isImgproxyConfigured()
    ? renditionSigner(
        info,
        'delivery',
      )(
        new Map([
          ['rs', resize({ type: 'fit', width: size, height: size })],
          ['q', quality(90)],
          ['f', format(rasterFormatOf(info.content_type))],
        ]),
      )
    : null
  if (!target) return c.text('Service Unavailable', 503, noStore)

  return relayImgproxy(target, {
    ifNoneMatch: c.req.header('if-none-match'),
    cacheControl: MARKED_CACHE_CONTROL,
    fallbackContentType: info.content_type,
    headers: {
      'content-disposition': contentDisposition(info.original_filename),
    },
  })
}

export function registerAssetDownloadRoute(
  app: Hono,
  credentials: CredentialSource,
  withAppPgClient: WithAppPgClient,
) {
  const streamForCredential = async (
    c: Context,
    query: { text: string; values: unknown[] },
  ) => {
    const lookup = await credentialLookup<StoredFileInfo>(
      credentials,
      withAppPgClient,
      c.req.raw,
      query,
    )
    if (typeof lookup === 'string') return lookupFailureResponse(c, lookup)
    return streamOriginal(c, lookup, ORIGINAL_CACHE_CONTROL)
  }

  app.get('/api/assets/:id/versions/:versionId/download', async (c) => {
    const { id, versionId } = c.req.param()
    if (!isUuid(id) || !isUuid(versionId)) return c.text('Bad Request', 400)
    if (!isStorageConfigured()) return c.text('Not Found', 404)
    return await streamForCredential(c, {
      text: VERSION_DOWNLOAD_INFO_SQL,
      values: [id, versionId],
    })
  })

  app.get('/api/assets/:id/download', async (c) => {
    const id = c.req.param('id')
    if (!isUuid(id)) return c.text('Bad Request', 400)
    if (!isStorageConfigured()) return c.text('Not Found', 404)

    if (c.req.query(DOWNLOAD_ORIGINAL_PARAM) === '1') {
      return streamForCredential(c, {
        text: DOWNLOAD_INFO_SQL,
        values: [id, true],
      })
    }

    const info = await fetchDownloadInfo(withAppPgClient, id)
    if (!info) return c.text('Not Found', 404)
    if (info.category !== 'image') {
      return streamOriginal(c, info, DOWNLOAD_CACHE_CONTROL)
    }
    return info.watermark
      ? relayMarked(c, info)
      : streamOriginal(c, info, IMAGE_CACHE_CONTROL)
  })
}
