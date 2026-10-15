import type { HonoRequest } from 'hono'
import type { Pool } from 'pg'

import { PgSimplifyInflectionPreset } from '@graphile/simplify-inflection'
import { classifyAuthzPgError, findKnownPgError } from '@rblocks/core/errors'
import { GraphQLError } from 'graphql'
import { makePgService } from 'postgraphile/adaptors/pg'
import { defaultMaskError } from 'postgraphile/grafserv'
import { PostGraphileAmberPreset } from 'postgraphile/presets/amber'

import type { AppAuthInstance } from '../lib/auth.js'
import type { WatchedSocket } from '../lib/socket-revalidation.js'

import { config } from '../config.js'
import { resolveAllowedOrigin } from '../lib/allowed-host.js'
import {
  FORBIDDEN_CODE,
  FORBIDDEN_MESSAGE,
  UNAUTHENTICATED_CODE,
  UNAUTHENTICATED_MESSAGE,
  UnauthenticatedError,
} from '../lib/graphql-errors.js'
import { revalidateSocket } from '../lib/socket-revalidation.js'
import {
  anonPgSettings,
  bearerPgSettings,
  livePermissions,
  hasSessionCookie,
  INVALID_BEARER_MESSAGE,
  sessionPgSettings,
} from './pg-settings.js'
import { AdminPlugin } from './plugins/admin/index.js'
import { AssetDeliveryPlugin } from './plugins/assets/delivery.js'
import { AssetExifPlugin } from './plugins/assets/exif.js'
import { AssetsPlugin } from './plugins/assets/index.js'
import {
  AssetResolveDeliveryPlugin,
  deliveryBudget,
} from './plugins/assets/resolve-delivery.js'
import { AuditEventInterfacePlugin } from './plugins/audit-event-interface.js'
import { AuditPublishDetailPlugin } from './plugins/audit-publish-detail.js'
import { CollectionNestingPlugin } from './plugins/collection-nesting.js'
import { CollectionValidationPlugin } from './plugins/collection-validation.js'
import { CollectionItemsBatchPlugin } from './plugins/collections/items-batch.js'
import { CollectionReferencedByPlugin } from './plugins/collections/referenced-by.js'
import { DocumentItemsBatchPlugin } from './plugins/documents/items-batch.js'
import { IndexSpecPlugin } from './plugins/index-spec.js'
import { ListPageArgsPlugin } from './plugins/list-page-args.js'
import { PublishOperationExtensionPlugin } from './plugins/publish-operation-extension.js'
import { ResolveDocumentPlugin } from './plugins/resolve-document/index.js'
import { SubscriptionsPlugin } from './plugins/subscriptions.js'
import { TsvectorCodecPlugin } from './plugins/tsvector-codec.js'
import {
  AvatarUrlPlugin,
  UserAssetsPlugin,
} from './plugins/user-assets/index.js'
import 'postgraphile/grafserv/hono/v4'
import 'postgraphile/grafserv/node'

interface PgLikeError {
  code?: string
  constraint?: string
  message?: string
  detail?: string
}

function jsonDetail(detail: string | undefined) {
  if (!detail?.startsWith('[') && !detail?.startsWith('{')) return {}
  try {
    return { detail: JSON.parse(detail) as unknown }
  } catch {
    return {}
  }
}

function readPgErrorMeta(error: unknown): PgLikeError | null {
  if (!error || typeof error !== 'object') return null
  const { code, constraint, message, detail } = error as PgLikeError
  if (typeof code !== 'string') return null
  return { code, constraint, message, detail }
}

function errorLocation({ nodes, source, positions, path }: GraphQLError) {
  return { nodes, source, positions, path }
}

// grafserv re-wraps context-callback errors as a bare `new
// GraphQLError(e.message)`, so UnauthenticatedError is only recognisable by message here.
function isUnauthenticated(error: GraphQLError) {
  return (
    error instanceof UnauthenticatedError ||
    error.originalError instanceof UnauthenticatedError ||
    error.message === INVALID_BEARER_MESSAGE ||
    error.message === UNAUTHENTICATED_MESSAGE
  )
}

function maskAuthzPgError(error: GraphQLError, pgMeta: PgLikeError) {
  const authz = classifyAuthzPgError(pgMeta.code, pgMeta.message)
  if (!authz) return null
  console.warn(
    `[authz] masked ${pgMeta.code} as ${authz}: ${pgMeta.message ?? ''}`,
  )
  const [message, code] =
    authz === 'unauthenticated'
      ? [UNAUTHENTICATED_MESSAGE, UNAUTHENTICATED_CODE]
      : [FORBIDDEN_MESSAGE, FORBIDDEN_CODE]
  return new GraphQLError(message, {
    ...errorLocation(error),
    extensions: { code },
  })
}

function maskPgError(error: GraphQLError, pgMeta: PgLikeError) {
  const known = findKnownPgError(pgMeta.code, pgMeta.constraint, pgMeta.message)
  if (!known) return maskAuthzPgError(error, pgMeta)
  return new GraphQLError(known.message, {
    ...errorLocation(error),
    originalError: error.originalError,
    extensions: { code: known.code, ...jsonDetail(pgMeta.detail) },
  })
}

function maskError(error: GraphQLError) {
  if (isUnauthenticated(error)) {
    return new GraphQLError(error.message, {
      ...errorLocation(error),
      extensions: { code: UNAUTHENTICATED_CODE },
    })
  }
  const pgMeta = readPgErrorMeta(error.originalError)
  return (pgMeta && maskPgError(error, pgMeta)) ?? defaultMaskError(error)
}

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

const plugins = [
  TsvectorCodecPlugin,
  IndexSpecPlugin,
  CollectionValidationPlugin,
  CollectionNestingPlugin,
  CollectionItemsBatchPlugin,
  CollectionReferencedByPlugin,
  DocumentItemsBatchPlugin,
  ListPageArgsPlugin,
  ResolveDocumentPlugin,
  AuditPublishDetailPlugin,
  AuditEventInterfacePlugin,
  SubscriptionsPlugin,
  PublishOperationExtensionPlugin,
  AssetsPlugin,
  UserAssetsPlugin,
  AvatarUrlPlugin,
  AssetDeliveryPlugin,
  AssetResolveDeliveryPlugin,
  AssetExifPlugin,
  AdminPlugin,
]

export function createPreset(
  pgPool: Pool,
  authInstance: AppAuthInstance,
  authDbPool: Pool,
): GraphileConfig.Preset {
  const admin = { auth: authInstance, authPool: authDbPool }
  const watchedSockets = new WeakSet<object>()
  const watchSubscriptionSocket = (
    socket: WatchedSocket | undefined,
    headers: Headers,
    settings: { 'jwt.claims.permissions': string },
  ) => {
    if (!socket || watchedSockets.has(socket)) return
    watchedSockets.add(socket)
    revalidateSocket(
      socket,
      settings['jwt.claims.permissions'].split(' '),
      () => livePermissions(headers, authInstance, pgPool),
    )
  }
  return {
    extends: [PostGraphileAmberPreset, PgSimplifyInflectionPreset],
    plugins,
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
        if (!headers) return admin
        const requestOrigin = getRequestOrigin(requestContext, headers)
        const basePg = args.contextValue?.pgSettings
        const settings =
          (await bearerPgSettings(headers, authInstance, basePg, pgPool)) ??
          (await sessionPgSettings(headers, authInstance, basePg))
        if (settings) {
          watchSubscriptionSocket(requestContext.ws?.socket, headers, settings)
          return {
            pgSettings: settings,
            requestOrigin,
            deliveryBudget: deliveryBudget(),
            ...admin,
          }
        }

        if (hasSessionCookie(headers)) throw new UnauthenticatedError()
        return { pgSettings: anonPgSettings(basePg), requestOrigin, ...admin }
      },
    },
  }
}
