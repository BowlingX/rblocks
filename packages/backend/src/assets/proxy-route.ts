import type { Context, Hono } from 'hono'

import { parseImgproxyOptions } from '@rblocks/core/cms/assets'
import { type AuthzErrorKind, classifyAuthzPgError } from '@rblocks/core/errors'
import { isUuid } from '@rblocks/core/utils/uuid'

import type { AuthApi } from '#lib/auth.js'
import type { WithAppPgClient } from '#pg/with-app-pg-client.js'

import { buildImgproxyUrl, isImgproxyConfigured } from '#lib/assets/imgproxy.js'
import { isStorageConfigured } from '#lib/storage/index.js'
import { sessionPgSettings } from '#pg/pg-settings.js'

interface ProxyAuth {
  api: Pick<AuthApi, 'getSession'>
}

interface RenderInfo {
  storage_key: string
  content_type: string
}

type RenderLookup = RenderInfo | 'not_found' | AuthzErrorKind

const PROXY_CACHE_CONTROL = 'private, max-age=3600'

async function fetchRenderInfo(
  proxyAuth: ProxyAuth,
  withAppPgClient: WithAppPgClient,
  headers: Headers,
  id: string,
): Promise<RenderLookup> {
  const pgSettings = await sessionPgSettings(headers, proxyAuth)
  if (!pgSettings) return 'unauthenticated'

  try {
    const { rows } = await withAppPgClient(pgSettings, (client) =>
      client.query<RenderInfo>({
        text: `select storage_key, content_type
               from app_private.get_asset_render_info($1)`,
        values: [id],
      }),
    )
    return rows[0] ?? 'not_found'
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string }
    const kind = classifyAuthzPgError(code, message)
    if (kind) return kind
    throw error
  }
}

async function relayImgproxy(
  target: string,
  ifNoneMatch: string | undefined,
  fallbackContentType: string,
): Promise<Response> {
  const upstream = await fetch(target, {
    headers: ifNoneMatch ? { 'if-none-match': ifNoneMatch } : {},
  })

  const etag = upstream.headers.get('etag')
  if (upstream.status === 304) {
    return new Response(null, {
      status: 304,
      headers: {
        'cache-control': PROXY_CACHE_CONTROL,
        ...(etag ? { etag } : {}),
      },
    })
  }
  if (!upstream.ok || !upstream.body) {
    return new Response('Not Found', { status: 404 })
  }

  const headers = new Headers({
    'cache-control': PROXY_CACHE_CONTROL,
    'content-type': upstream.headers.get('content-type') ?? fallbackContentType,
  })
  if (etag) headers.set('etag', etag)

  return new Response(upstream.body, { status: 200, headers })
}

export function registerAssetProxyRoute(
  app: Hono,
  proxyAuth: ProxyAuth,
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

    const lookup = await fetchRenderInfo(
      proxyAuth,
      withAppPgClient,
      c.req.raw.headers,
      id,
    )
    if (lookup === 'unauthenticated') return c.text('Unauthorized', 401)
    if (lookup === 'forbidden') return c.text('Forbidden', 403)
    if (lookup === 'not_found') return c.text('Not Found', 404)

    return relayImgproxy(
      buildImgproxyUrl(lookup.storage_key, options),
      c.req.header('if-none-match'),
      lookup.content_type,
    )
  }

  app.get('/api/assets/:id/proxy', handleProxy)
  app.get('/api/assets/:id/proxy/:options{.+}', handleProxy)
}
