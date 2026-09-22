import type { Context, Hono } from 'hono'

import {
  type Anchor,
  type ImgproxyOptions,
  parseImgproxyOptions,
  PROXY_CLEAN_PARAM,
} from '@rblocks/core/cms/assets'
import { isUuid } from '@rblocks/core/utils/uuid'

import type { WithAppPgClient } from '#pg/with-app-pg-client.js'

import { isImgproxyConfigured, renditionSigner } from '#lib/assets/imgproxy.js'
import { relayImgproxy } from '#lib/assets/relay.js'
import { isStorageConfigured } from '#lib/storage/index.js'

import {
  lookupFailureResponse,
  type SessionAuth,
  sessionLookup,
} from './session-lookup.js'

interface RenderInfo {
  storage_key: string
  content_type: string
  watermark: boolean
  watermark_position: Anchor | null
}

interface ProxyRequest {
  id: string
  options: ImgproxyOptions
  mode: 'delivery' | 'clean'
}

function parseProxyRequest(c: Context): ProxyRequest | null {
  const id = c.req.param('id') ?? ''
  if (!isUuid(id)) return null
  const options = parseImgproxyOptions(c.req.param('options') ?? '')
  if (!options) return null
  const mode = c.req.query(PROXY_CLEAN_PARAM) === '1' ? 'clean' : 'delivery'
  return { id, options, mode }
}

export function registerAssetProxyRoute(
  app: Hono,
  proxyAuth: SessionAuth,
  withAppPgClient: WithAppPgClient,
) {
  if (!isStorageConfigured() || !isImgproxyConfigured()) return

  const handleProxy = async (c: Context) => {
    const request = parseProxyRequest(c)
    if (!request) return c.text('Bad Request', 400)

    const lookup = await sessionLookup<RenderInfo>(
      proxyAuth,
      withAppPgClient,
      c.req.raw.headers,
      {
        text: `select storage_key, content_type, watermark, watermark_position
               from app_private.get_asset_render_info($1)`,
        values: [request.id],
      },
    )
    if (typeof lookup === 'string') return lookupFailureResponse(c, lookup)

    const sign = renditionSigner(lookup, request.mode, request.options)
    return relayImgproxy(sign(request.options), {
      ifNoneMatch: c.req.header('if-none-match'),
      // The mark can move under an unchanged URL, so watermarked renditions revalidate by ETag.
      cacheControl: sign.watermark
        ? 'private, no-cache'
        : 'private, max-age=3600',
      fallbackContentType: lookup.content_type,
    })
  }

  app.get('/api/assets/:id/proxy', handleProxy)
  app.get('/api/assets/:id/proxy/:options{.+}', handleProxy)
}
