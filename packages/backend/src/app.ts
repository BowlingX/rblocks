import type { Hono } from 'hono'
import type { UpgradeWebSocket } from 'hono/ws'
import type { PostGraphileInstance } from 'postgraphile'

import {
  oauthProviderAuthServerMetadata,
  oauthProviderOpenIdConfigMetadata,
} from '@better-auth/oauth-provider'
import { cors } from 'hono/cors'
import { grafserv } from 'postgraphile/grafserv/hono/v4'

import type { auth } from './lib/auth.js'

import { registerAssetDownloadRoute } from './assets/download-route.js'
import { registerAssetProxyRoute } from './assets/proxy-route.js'
import { config } from './config.js'

type AuthApi = (typeof auth)['api']

interface AuthInstance {
  handler: (typeof auth)['handler']
  api: Pick<AuthApi, 'getSession'> &
    Partial<Pick<AuthApi, 'getOAuthServerConfig' | 'getOpenIdConfig'>>
}

export function createApp(
  app: Hono,
  pgl: PostGraphileInstance,
  auth: AuthInstance,
  upgradeWebSocket?: UpgradeWebSocket,
) {
  app.get('/healthz', (c) => c.json({ status: 'ok' }))

  app.use(
    '/api/*',
    cors({
      origin: [...config.TRUSTED_ORIGINS],
      credentials: true,
    }),
  )

  // RFC 8414 + OIDC discovery — required to live outside the `/api/auth`
  // basePath (https://better-auth.com/docs/plugins/oauth-provider#well-known).
  // The OAuth Authorization Server metadata path encodes the issuer-path; for
  // basePath `/api/auth` that means `/.well-known/oauth-authorization-server/api/auth`.
  if (auth.api.getOAuthServerConfig) {
    const handler = oauthProviderAuthServerMetadata(
      auth as Parameters<typeof oauthProviderAuthServerMetadata>[0],
    )
    app.get('/.well-known/oauth-authorization-server/api/auth', (c) =>
      handler(c.req.raw),
    )
  }
  if (auth.api.getOpenIdConfig) {
    const handler = oauthProviderOpenIdConfigMetadata(
      auth as Parameters<typeof oauthProviderOpenIdConfigMetadata>[0],
    )
    app.get('/api/auth/.well-known/openid-configuration', (c) =>
      handler(c.req.raw),
    )
  }

  app.on(['POST', 'GET'], '/api/auth/*', (c) => {
    return auth.handler(c.req.raw)
  })

  registerAssetDownloadRoute(app)
  registerAssetProxyRoute(app, auth)

  const serv = pgl.createServ((servConfig) => {
    if (!upgradeWebSocket) {
      servConfig.preset!.grafserv!.websockets = false
    }
    return grafserv(servConfig, upgradeWebSocket)
  })

  const ready = serv.addTo(app).catch((e) => {
    console.error(e)
    process.exit(1)
  })

  return { serv, ready }
}
