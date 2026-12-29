import type { HonoRequest } from 'hono'
import type { Pool } from 'pg'

import { PgSimplifyInflectionPreset } from '@graphile/simplify-inflection'
import { classifyAuthzPgError, findKnownPgError } from '@rblocks/core/errors'
import { logger } from '@rblocks/core/logger'
import { GraphQLError } from 'graphql'
import { makePgService } from 'postgraphile/adaptors/pg'
import { PostGraphileAmberPreset } from 'postgraphile/presets/amber'

import type { AppAuthInstance } from '#lib/auth.js'
import type { AppPgSettings } from '#pg/types.js'

import { config } from '#config.js'
import { resolveAllowedOrigin } from '#lib/allowed-host.js'
import {
  FORBIDDEN_CODE,
  FORBIDDEN_MESSAGE,
  UNAUTHENTICATED_CODE,
  UNAUTHENTICATED_MESSAGE,
  UnauthenticatedError,
} from '#lib/graphql-errors.js'
import { revalidateSocket } from '#lib/socket-revalidation.js'
import {
  ObservabilityPlugin,
  maskInternalError,
} from '#observability/graphql.js'
import {
  type CredentialRequest,
  INVALID_BEARER_MESSAGE,
} from '#pg/access-token.js'
import {
  anonPgSettings,
  livePermissions,
  requestPgSettings,
} from '#pg/pg-settings.js'
import { AdminPlugin } from '#pg/plugins/admin/index.js'
import { AssetDeliveryPlugin } from '#pg/plugins/assets/delivery.js'
import { AssetExifPlugin } from '#pg/plugins/assets/exif.js'
import { AssetsPlugin } from '#pg/plugins/assets/index.js'
import { AssetResolveDeliveryPlugin } from '#pg/plugins/assets/resolve-delivery.js'
import { AuditEventInterfacePlugin } from '#pg/plugins/audit-event-interface.js'
import { AuditPublishDetailPlugin } from '#pg/plugins/audit-publish-detail.js'
import { CollectionNestingPlugin } from '#pg/plugins/collection-nesting.js'
import { CollectionValidationPlugin } from '#pg/plugins/collection-validation.js'
import { CollectionItemsBatchPlugin } from '#pg/plugins/collections/items-batch.js'
import { CollectionReferencedByPlugin } from '#pg/plugins/collections/referenced-by.js'
import { CollectionWritesPlugin } from '#pg/plugins/collections/writes.js'
import { DocumentCreatePlugin } from '#pg/plugins/documents/create.js'
import { DocumentItemsBatchPlugin } from '#pg/plugins/documents/items-batch.js'
import { IndexSpecPlugin } from '#pg/plugins/index-spec.js'
import { ListPageArgsPlugin } from '#pg/plugins/list-page-args.js'
import { NoIntrospectionPlugin } from '#pg/plugins/no-introspection.js'
import { PublishOperationExtensionPlugin } from '#pg/plugins/publish-operation-extension.js'
import { ResolveDocumentPlugin } from '#pg/plugins/resolve-document/index.js'
import { SubscriptionTimeoutPlugin } from '#pg/plugins/subscription-timeout.js'
import { SubscriptionsPlugin } from '#pg/plugins/subscriptions.js'
import { TsvectorCodecPlugin } from '#pg/plugins/tsvector-codec.js'
import {
  AvatarUrlPlugin,
  UserAssetsPlugin,
} from '#pg/plugins/user-assets/index.js'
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

function socketOwner(settings: AppPgSettings) {
  return {
    userId: settings['jwt.claims.user_id'] ?? '',
    clientId: settings['jwt.claims.client_id'] ?? null,
  }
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
  logger.warn(
    { code: pgMeta.code, authz, component: 'graphql' },
    'Authorization error masked',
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
    extensions: {
      code: known.code,
      ...jsonDetail(pgMeta.detail),
      ...(known.forwardReason && pgMeta.message
        ? { reason: pgMeta.message }
        : {}),
    },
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
  return (pgMeta && maskPgError(error, pgMeta)) ?? maskInternalError(error)
}

function getRequest(
  requestContext: Partial<Grafast.RequestContext>,
): CredentialRequest | null {
  const honoRequest = requestContext.honov4?.ctx?.req.raw
  if (honoRequest) return honoRequest

  const wsRequest = (requestContext.ws?.request as HonoRequest | undefined)?.raw
  if (!wsRequest) return null
  const { headers, method, url } = wsRequest
  return { headers, method, url, socket: requestContext.ws?.socket }
}

const plugins = [
  ObservabilityPlugin,
  TsvectorCodecPlugin,
  IndexSpecPlugin,
  CollectionValidationPlugin,
  CollectionWritesPlugin,
  CollectionNestingPlugin,
  CollectionItemsBatchPlugin,
  CollectionReferencedByPlugin,
  DocumentCreatePlugin,
  DocumentItemsBatchPlugin,
  ListPageArgsPlugin,
  ResolveDocumentPlugin,
  AuditPublishDetailPlugin,
  AuditEventInterfacePlugin,
  SubscriptionsPlugin,
  SubscriptionTimeoutPlugin,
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
  const isDevelopment = config.GRAPHILE_ENV === 'development'
  const introspection = config.GRAPHQL_INTROSPECTION ?? isDevelopment
  return {
    extends: [PostGraphileAmberPreset, PgSimplifyInflectionPreset],
    plugins: introspection ? plugins : [...plugins, NoIntrospectionPlugin],
    pgServices: [
      makePgService({
        pool: pgPool,
        superuserConnectionString: config.OWNER_DATABASE_URL,
        schemas: ['app_public'],
      }),
    ],
    grafserv: {
      graphqlPath: '/api/graphql',
      graphiql: isDevelopment,
      graphiqlPath: '/api/graphiql',
      eventStreamPath: '/api/graphql/stream',
      websockets: true,
      maskError,
    },
    grafast: {
      explain: isDevelopment,
      timeouts: {
        planning: config.GRAPHQL_PLANNING_TIMEOUT || undefined,
        execution: config.GRAPHQL_EXECUTION_TIMEOUT || undefined,
      },
      async context(requestContext, args) {
        const request = getRequest(requestContext)
        if (!request) return { ...admin }
        const { headers } = request
        const requestOrigin = resolveAllowedOrigin(headers, request.url)
        const basePg = args.contextValue?.pgSettings
        const credential = await requestPgSettings(
          request,
          authInstance,
          pgPool,
        )
        const socket = requestContext.ws?.socket
        if (credential && socket) {
          revalidateSocket(
            socket,
            credential['jwt.claims.permissions'].split(' ').filter(Boolean),
            (fresh) => livePermissions(headers, authInstance, pgPool, fresh),
            socketOwner(credential),
          )
        }
        const pgSettings = credential
          ? { ...basePg, ...credential }
          : anonPgSettings(basePg)
        return { pgSettings, requestOrigin, ...admin }
      },
    },
  }
}
