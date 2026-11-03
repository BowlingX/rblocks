import 'server-only'
import {
  NATIVE_APP_CLIENT_ID,
  NATIVE_APP_SCOPES,
} from '@rblocks/core/auth-actions'
import { resolveBackendUrls } from '@rblocks/core/internal/app/backend-urls.js'
import { CORE_VERSION } from '@rblocks/core/version'
import { VIEWPORT_PRESET_IDS, viewportFrame } from '@rblocks/core/viewport'
import {
  NATIVE_BRIDGE_VERSION,
  PAGE_CAPABILITIES,
} from '@rblocks/native-bridge'
import {
  type DiscoveryDocument,
  discoveryDocumentSchema,
  PROTOCOL_VERSION,
} from '@rblocks/native-bridge/protocol'

import type { App } from '#define.js'

const CACHE_CONTROL = 'public, max-age=300'

/** Public backend URLs: `BLOCKS_GRAPHQL_URL` and `BLOCKS_COLLAB_URL` may point inside the cluster, so they derive from `BLOCKS_BASE_URL` like the editor's. */
function backendUrls(baseURL: string) {
  const { graphqlUrl, collaborationUrl, assetProxyBase, avatarBase } =
    resolveBackendUrls({ baseURL })
  return { graphqlUrl, collaborationUrl, assetProxyBase, avatarBase }
}

function discoveryDocument({ env, paths }: App): DiscoveryDocument {
  return discoveryDocumentSchema.parse({
    versions: { core: CORE_VERSION, nativeBridge: NATIVE_BRIDGE_VERSION },
    protocol: {
      min: { major: PROTOCOL_VERSION.major, minor: 0 },
      max: PROTOCOL_VERSION,
    },
    capabilities: [...PAGE_CAPABILITIES],
    native: {
      url: new URL(paths.native, env.BLOCKS_SELF_URL).href,
      presets: VIEWPORT_PRESET_IDS.map((id) => viewportFrame(id)),
    },
    backend: backendUrls(env.BLOCKS_BASE_URL),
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
