import 'server-only'
import { NATIVE_APP_CLIENT_PATH } from '@rblocks/core/auth-actions'
import { resolveBackendUrls } from '@rblocks/core/internal/app/backend-urls.js'
import { logger } from '@rblocks/core/logger'
import { CORE_VERSION } from '@rblocks/core/version'
import {
  type DiscoveryDocument,
  discoveryDocumentSchema,
} from '@rblocks/native-bridge/protocol'
import {
  NATIVE_BRIDGE_VERSION,
  NATIVE_PAGE,
  pageDescriptor,
} from '@rblocks/native-bridge/version'
import { cacheLife } from 'next/cache'
import * as z from 'zod'

import type { App } from '#define.js'

import { appById } from '#apps.js'
import { CACHE_LIFE } from '#cache-life.js'
import { siteRevision } from '#site-revision.js'

const BACKEND_TIMEOUT_MS = 5_000

const { redirectUri, scopes } = discoveryDocumentSchema.shape.auth.shape
const nativeClientSchema = z.object({ redirectUri, scopes })

async function cachedDiscoveryDocument(appId: string) {
  'use cache'
  const app = appById(appId)
  const { env } = app
  const query = new URLSearchParams({ client_id: env.BLOCKS_NATIVE_CLIENT_ID })
  const response = await fetch(
    `${env.BLOCKS_AUTH_URL}${NATIVE_APP_CLIENT_PATH}?${query.toString()}`,
    { signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS) },
  )
  if (response.status === 404) {
    cacheLife('cms-absent')
    logger.warn(
      { clientId: env.BLOCKS_NATIVE_CLIENT_ID, component: 'discovery' },
      'No native app client with session handoff; discovery answers 503',
    )
    return null
  }
  if (!response.ok) {
    throw new Error(
      `The backend answered ${response.status} for native app client ${env.BLOCKS_NATIVE_CLIENT_ID}`,
    )
  }
  cacheLife('native-client')
  return discoveryDocument(app, nativeClientSchema.parse(await response.json()))
}

function discoveryDocument(
  { env, paths }: App,
  client: z.infer<typeof nativeClientSchema>,
): DiscoveryDocument {
  const { protocol, capabilities, presets, locales } =
    pageDescriptor(NATIVE_PAGE)
  return discoveryDocumentSchema.parse({
    versions: { core: CORE_VERSION, nativeBridge: NATIVE_BRIDGE_VERSION },
    protocol,
    capabilities,
    native: {
      url: new URL(paths.native, env.BLOCKS_SELF_URL).href,
      presets,
      locales,
    },
    backend: resolveBackendUrls({ baseURL: env.BLOCKS_BASE_URL }),
    auth: {
      issuer: env.BLOCKS_AUTH_ISSUER,
      resource: env.BLOCKS_BASE_URL,
      clientId: env.BLOCKS_NATIVE_CLIENT_ID,
      redirectUri: client.redirectUri,
      scopes: client.scopes,
    },
  })
}

const unavailable = () =>
  new Response(null, { status: 503, headers: { 'cache-control': 'no-store' } })

/** Serves the document the native app reads at `/.well-known/rblocks` before it signs in; 503 while the backend has no native app client to name. */
export function createDiscoveryRoute(app: App) {
  return async () => {
    try {
      const document = await cachedDiscoveryDocument(app.id)
      if (!document) return unavailable()
      return Response.json(
        { ...document, schemaRevision: siteRevision() },
        {
          headers: {
            'cache-control': `public, max-age=${CACHE_LIFE['native-client'].revalidate}`,
          },
        },
      )
    } catch (error) {
      logger.error(
        { err: error, component: 'discovery' },
        'Discovery document unavailable; answering 503',
      )
      return unavailable()
    }
  }
}
