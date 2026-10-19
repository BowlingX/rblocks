import type { HttpBindings } from '@hono/node-server'
import type { Hono } from 'hono'
import type { UpgradeWebSocket } from 'hono/ws'
import type { Pool } from 'pg'
import type { PostGraphileInstance } from 'postgraphile'

import {
  oauthProviderAuthServerMetadata,
  oauthProviderOpenIdConfigMetadata,
} from '@better-auth/oauth-provider'
import { logger } from '@rblocks/core/logger'
import { TRACE_RESPONSE_HEADERS } from '@rblocks/core/observability'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { makePgAdaptorWithPgClient } from 'postgraphile/adaptors/pg'
import { grafserv } from 'postgraphile/grafserv/hono/v4'

import type { Auth, AuthApi } from '#lib/auth.js'

import { registerAvatarRoute } from '#assets/avatar-route.js'
import { registerAssetDownloadRoute } from '#assets/download-route.js'
import { registerAssetProxyRoute } from '#assets/proxy-route.js'
import { config } from '#config.js'
import { withClientIp } from '#lib/client-ip.js'
import { listenForRevocations } from '#lib/revocation-listener.js'
import { refuseUntrustedUpgrade } from '#lib/trusted-origin.js'
import { isRequestLogged } from '#observability/request.js'

// Token-authenticated endpoints of the OAuth flow: no cookie is ever read, so
// the Origin carries no authority and browser MCP clients from origins we
// can't enumerate must be able to call them. Cookie flows (authorize,
// consent) stay allow-listed and credentialed.
const PUBLIC_OAUTH_PATHS = new Set([
  '/api/auth/oauth2/token',
  '/api/auth/oauth2/register',
  '/api/auth/oauth2/introspect',
  '/api/auth/oauth2/revoke',
  '/api/auth/oauth2/userinfo',
  '/api/auth/.well-known/openid-configuration',
])

const peerAddress = (env: unknown) =>
  (env as Partial<HttpBindings> | undefined)?.incoming?.socket.remoteAddress

interface AuthInstance {
  handler: Auth['handler']
  api: Pick<AuthApi, 'getSession'> &
    Partial<Pick<AuthApi, 'getOAuthServerConfig' | 'getOpenIdConfig'>>
}

export interface AppDeps {
  pgl: PostGraphileInstance
  auth: AuthInstance
  pool: Pool
  upgradeWebSocket?: UpgradeWebSocket
}

function registerGraphqlRoute(app: Hono, { pgl, upgradeWebSocket }: AppDeps) {
  listenForRevocations(pgl)
  const serv = pgl.createServ((servConfig) => {
    if (!upgradeWebSocket) {
      servConfig.preset!.grafserv!.websockets = false
    }
    return grafserv(servConfig, upgradeWebSocket)
  })
  app.use('/api/graphql', refuseUntrustedUpgrade)
  const ready = serv.addTo(app).catch((e) => {
    logger.fatal({ err: e }, 'GraphQL server initialization failed')
    throw e
  })
  return { serv, ready }
}

export function createApp(app: Hono, deps: AppDeps) {
  app.onError((error, c) => {
    if (error instanceof HTTPException) return error.getResponse()
    if (!isRequestLogged(c.req.raw))
      logger.error({ err: error, component: 'http' }, 'Request failed')
    return c.text('Internal Server Error', 500)
  })
  const { auth, pool } = deps
  app.get('/healthz', (c) =>
    c.json({ status: 'ok', version: config.RBLOCKS_VERSION }),
  )

  const exposeHeaders = ['x-request-id', ...TRACE_RESPONSE_HEADERS]
  const publicCors = cors({ origin: '*', exposeHeaders })
  const trustedCors = cors({
    origin: [...config.TRUSTED_ORIGINS],
    credentials: true,
    exposeHeaders,
  })
  app.use('/api/*', (c, next) =>
    PUBLIC_OAUTH_PATHS.has(c.req.path)
      ? publicCors(c, next)
      : trustedCors(c, next),
  )

  // RFC 8414 + OIDC discovery must live outside the `/api/auth` basePath; the
  // metadata path encodes it, giving `/.well-known/oauth-authorization-server/api/auth`.
  if (auth.api.getOAuthServerConfig) {
    const handler = oauthProviderAuthServerMetadata(
      auth as Parameters<typeof oauthProviderAuthServerMetadata>[0],
    )
    // Public discovery document read by MCP clients from origins we can't enumerate.
    app.use('/.well-known/oauth-authorization-server/*', publicCors)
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

  app.on(['POST', 'GET'], '/api/auth/*', (c) =>
    auth.handler(
      withClientIp(c.req.raw, peerAddress(c.env), config.TRUSTED_PROXIES),
    ),
  )

  const withAppPgClient = makePgAdaptorWithPgClient(pool)
  registerAssetDownloadRoute(app, auth, withAppPgClient)
  registerAssetProxyRoute(app, auth, withAppPgClient)
  registerAvatarRoute(app, pool)

  return registerGraphqlRoute(app, deps)
}
