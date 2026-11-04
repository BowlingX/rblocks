import 'server-only'
import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_SCOPES,
} from '@rblocks/core/auth-actions'
import { resolveBackendUrls } from '@rblocks/core/internal/app/backend-urls.js'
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

import type { App } from '#define.js'

const CACHE_CONTROL = 'public, max-age=300'

function discoveryDocument({ env, paths }: App): DiscoveryDocument {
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
      clientId: NATIVE_APP_CLIENT_ID,
      scopes: [...NATIVE_APP_SCOPES],
    },
  })
}

/** Serves the document the native app reads at `/.well-known/rblocks` before it signs in. */
export function createDiscoveryRoute(app: App) {
  let body: string | null = null
  return () => {
    body ??= JSON.stringify(discoveryDocument(app))
    return new Response(body, {
      headers: {
        'content-type': 'application/json',
        'cache-control': CACHE_CONTROL,
      },
    })
  }
}
