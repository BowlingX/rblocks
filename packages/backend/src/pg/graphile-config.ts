import type { HonoRequest } from 'hono'
import type { Pool } from 'pg'

import { PgSimplifyInflectionPreset } from '@graphile/simplify-inflection'
import { classifyAuthzPgError, findKnownPgError } from '@rblocks/core/errors'
import { GraphQLError } from 'graphql'
import { makePgService } from 'postgraphile/adaptors/pg'
import { defaultMaskError } from 'postgraphile/grafserv'
import { PostGraphileAmberPreset } from 'postgraphile/presets/amber'

import { config } from '../config.js'
import { resolveAllowedOrigin } from '../lib/allowed-host.js'
import { auth } from '../lib/auth.js'
import {
  FORBIDDEN_CODE,
  FORBIDDEN_MESSAGE,
  UNAUTHENTICATED_CODE,
  UNAUTHENTICATED_MESSAGE,
  UnauthenticatedError,
} from '../lib/graphql-errors.js'
import {
  anonPgSettings,
  bearerPgSettings,
  hasSessionCookie,
  INVALID_BEARER_MESSAGE,
  sessionPgSettings,
} from './pg-settings.js'
import { AssetDeliveryPlugin } from './plugins/assets/delivery.js'
import { AssetExifPlugin } from './plugins/assets/exif.js'
import { AssetsPlugin } from './plugins/assets/index.js'
import { AssetResolveDeliveryPlugin } from './plugins/assets/resolve-delivery.js'
import { AuditPublishDetailPlugin } from './plugins/audit-publish-detail.js'
import { PublishOperationExtensionPlugin } from './plugins/publish-operation-extension.js'
import { ResolveDocumentPlugin } from './plugins/resolve-document.js'
import { SubscriptionsPlugin } from './plugins/subscriptions.js'
import { TsvectorCodecPlugin } from './plugins/tsvector-codec.js'
import 'postgraphile/grafserv/hono/v4'
import 'postgraphile/grafserv/node'

import { pool } from './pool.js'

interface PgLikeError {
  code?: string
  constraint?: string
  message?: string
}

function readPgErrorMeta(error: unknown): PgLikeError | null {
  if (!error || typeof error !== 'object') return null
  const { code, constraint, message } = error as PgLikeError
  if (typeof code !== 'string') return null
  return { code, constraint, message }
}

function maskError(error: GraphQLError) {
  // grafserv re-wraps an error thrown from the grafast context callback as a
  // bare `new GraphQLError(e.message)`, dropping its type and extensions — so a
  // context-thrown UnauthenticatedError is only recognisable by message here.
  if (
    error instanceof UnauthenticatedError ||
    error.originalError instanceof UnauthenticatedError ||
    error.message === INVALID_BEARER_MESSAGE ||
    error.message === UNAUTHENTICATED_MESSAGE
  ) {
    return new GraphQLError(error.message, {
      nodes: error.nodes,
      source: error.source,
      positions: error.positions,
      path: error.path,
      extensions: { code: UNAUTHENTICATED_CODE },
    })
  }
  const pgMeta = readPgErrorMeta(error.originalError)
  if (pgMeta) {
    const known = findKnownPgError(
      pgMeta.code,
      pgMeta.constraint,
      pgMeta.message,
    )
    if (known) {
      return new GraphQLError(known.message, {
        nodes: error.nodes,
        source: error.source,
        positions: error.positions,
        path: error.path,
        originalError: error.originalError,
        extensions: { code: known.code },
      })
    }
    const authz = classifyAuthzPgError(pgMeta.code, pgMeta.message)
    if (authz) {
      console.warn(
        `[authz] masked ${pgMeta.code} as ${authz}: ${pgMeta.message ?? ''}`,
      )
      const [message, code] =
        authz === 'unauthenticated'
          ? [UNAUTHENTICATED_MESSAGE, UNAUTHENTICATED_CODE]
          : [FORBIDDEN_MESSAGE, FORBIDDEN_CODE]
      return new GraphQLError(message, {
        nodes: error.nodes,
        source: error.source,
        positions: error.positions,
        path: error.path,
        extensions: { code },
      })
    }
  }
  return defaultMaskError(error)
}

type AuthApi = (typeof auth)['api']

function getHeaders(requestContext: Partial<Grafast.RequestContext>) {
  const honoHeaders = requestContext.honov4?.ctx?.req.raw.headers
  if (honoHeaders) return honoHeaders

  const nodeHeaders = requestContext.node?.req.headers
  if (nodeHeaders) return new Headers(nodeHeaders as HeadersInit)

  const wsRequest = requestContext.ws?.request as HonoRequest | undefined
  const wsHeaders = wsRequest?.raw.headers
  if (wsHeaders) return wsHeaders

  return null
}

function getRequestOrigin(
  requestContext: Partial<Grafast.RequestContext>,
  headers: Headers,
): string | null {
  const rawUrl =
    requestContext.honov4?.ctx?.req.raw.url ??
    (requestContext.ws?.request as HonoRequest | undefined)?.raw.url
  return resolveAllowedOrigin(headers, rawUrl ?? undefined)
}

export function createPreset<
  A extends { api: Pick<AuthApi, 'getSession' | 'getJwks'> },
>(pgPool: Pool, authInstance: A): GraphileConfig.Preset {
  return {
    extends: [PostGraphileAmberPreset, PgSimplifyInflectionPreset],
    plugins: [
      TsvectorCodecPlugin,
      ResolveDocumentPlugin,
      AuditPublishDetailPlugin,
      SubscriptionsPlugin,
      PublishOperationExtensionPlugin,
      AssetsPlugin,
      AssetDeliveryPlugin,
      AssetResolveDeliveryPlugin,
      AssetExifPlugin,
    ],
    pgServices: [
      makePgService({
        pool: pgPool,
        superuserConnectionString: config.OWNER_DATABASE_URL,
        schemas: ['app_public'],
      }),
    ],
    grafserv: {
      graphqlPath: '/api/graphql',
      graphiqlPath:
        config.GRAPHILE_ENV === 'development' ? '/api/graphiql' : undefined,
      eventStreamPath: '/api/graphql/stream',
      websockets: true,
      maskError,
    },
    grafast: {
      explain: config.GRAPHILE_ENV === 'development',
      async context(requestContext, args) {
        const headers = getHeaders(requestContext)
        if (!headers) {
          return { pgSettings: args.contextValue?.pgSettings }
        }
        const requestOrigin = getRequestOrigin(requestContext, headers)
        const basePg = args.contextValue?.pgSettings
        const settings =
          (await sessionPgSettings(headers, authInstance, basePg)) ??
          (await bearerPgSettings(headers, authInstance, basePg))
        if (settings) return { pgSettings: settings, requestOrigin }

        if (hasSessionCookie(headers)) throw new UnauthenticatedError()
        return { pgSettings: anonPgSettings(basePg), requestOrigin }
      },
    },
  }
}

export const preset = createPreset(pool, auth)
