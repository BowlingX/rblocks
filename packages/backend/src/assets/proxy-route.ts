import type { Context, Hono } from 'hono'

import { type Anchor, parseImgproxyOptions } from '@rblocks/core/cms/assets'
import { isUuid } from '@rblocks/core/utils/uuid'

import type { WithAppPgClient } from '#pg/with-app-pg-client.js'

import { isImgproxyConfigured, renditionSigner } from '#lib/assets/imgproxy.js'
import { relayImgproxy } from '#lib/assets/relay.js'
import { isStorageConfigured } from '#lib/storage/index.js'

import {
  LOOKUP_FAILURE,
  type SessionAuth,
  sessionLookup,
} from './session-lookup.js'

interface RenderInfo {
  storage_key: string
  content_type: string
  watermark: boolean
  watermark_position: Anchor | null
}

export function registerAssetProxyRoute(
  app: Hono,
  proxyAuth: SessionAuth,
  withAppPgClient: WithAppPgClient,
) {
  const handleProxy = async (c: Context) => {
    const id = c.req.param('id') ?? ''
    if (!isUuid(id)) return c.text('Bad Request', 400)
    const options = parseImgproxyOptions(c.req.param('options') ?? '')
    if (!options) return c.text('Bad Request', 400)
    if (!isStorageConfigured() || !isImgproxyConfigured()) {
      return c.text('Not Found', 404)
    }

    const lookup = await sessionLookup<RenderInfo>(
      proxyAuth,
      withAppPgClient,
      c.req.raw.headers,
      {
        text: `select storage_key, content_type, watermark, watermark_position
               from app_private.get_asset_render_info($1)`,
        values: [id],
      },
    )
    if (typeof lookup === 'string') {
      const [text, status] = LOOKUP_FAILURE[lookup]
      return c.text(text, status)
    }

    const mode = c.req.query('clean') === '1' ? 'clean' : 'delivery'
    const sign = renditionSigner(lookup, mode, options)
    const target = sign(options)
    if (!target) return c.text('Not Found', 404)

    return relayImgproxy(target, {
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
