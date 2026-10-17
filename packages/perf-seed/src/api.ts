import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import { config } from '@rblocks/backend/config'
import { createAuth } from '@rblocks/backend/lib/auth'
import {
  appPermissionsForRole,
  SERVICE_ROLE,
} from '@rblocks/backend/lib/permissions'
import { createPreset } from '@rblocks/backend/pg/graphile-config'
import { releaseDatabase } from '@rblocks/backend/pg/pgl'
import { authPool, pool } from '@rblocks/backend/pg/pool'
import { scopesForPermissions } from '@rblocks/core/auth-actions'
import { print } from 'graphql'
import { postgraphile } from 'postgraphile'
import { grafast } from 'postgraphile/grafast'

import type { SeedActor } from './db.js'

type PgSettings = Record<string, string>

/** The claims a signed-in session (or, with `clientId`, a delegated access token) would carry. */
function userPgSettings(actor: SeedActor): PgSettings {
  const permissions = appPermissionsForRole(actor.role)
  return {
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': actor.userId,
    'jwt.claims.email': actor.email,
    'jwt.claims.name': actor.name,
    'jwt.claims.role': actor.role,
    'jwt.claims.permissions': permissions.join(' '),
    ...(actor.clientId && {
      'jwt.claims.client_id': actor.clientId,
      'jwt.claims.grantable_scopes':
        scopesForPermissions(permissions).join(' '),
    }),
  }
}

/** The claims of a machine client's access token, acting as its service identity. */
function machinePgSettings(clientId: string, permissions: readonly string[]) {
  return {
    role: config.DB_ROLE_USER,
    'jwt.claims.user_id': clientId,
    'jwt.claims.client_id': clientId,
    'jwt.claims.role': SERVICE_ROLE,
    'jwt.claims.permissions': permissions.join(' '),
  }
}

/**
 * Requests derive their claims from the session in the preset's context callback; an in-process
 * caller hands them over as `seedPgSettings` instead. Runs after PgContextPlugin reserved the key.
 */
const SeedClaimsPlugin: GraphileConfig.Plugin = {
  name: 'SeedClaimsPlugin',
  version: '1.0.0',
  grafast: {
    middleware: {
      prepareArgs(next, { args }) {
        const context = args.contextValue as {
          pgSettings?: PgSettings
          seedPgSettings?: PgSettings
        }
        context.pgSettings = context.seedPgSettings
        return next()
      },
    },
  },
}

export type Run = <TData, TVariables>(
  document: TypedDocumentNode<TData, TVariables>,
  variables: TVariables,
) => Promise<TData>

const sources = new WeakMap<object, string>()

function sourceOf(document: TypedDocumentNode<unknown, never>) {
  const source = sources.get(document) ?? print(document)
  sources.set(document, source)
  return source
}

function dataOf(result: Awaited<ReturnType<typeof grafast>>) {
  if ('data' in result && !result.errors?.length) return result.data as never
  const { errors } = result as { errors?: unknown }
  throw new Error(`GraphQL operation failed: ${JSON.stringify(errors)}`)
}

export interface ExplainedSql {
  query: string
  /** `EXPLAIN (ANALYZE, BUFFERS)` output, present when DEBUG enables `@dataplan/pg:PgExecutor:explain`. */
  explain?: string
}

function explainOf(result: Awaited<ReturnType<typeof grafast>>) {
  const { extensions } = result as {
    extensions?: { explain?: { operations?: { type: string }[] } }
  }
  return (extensions?.explain?.operations ?? []).filter(
    (operation): operation is ExplainedSql & { type: string } =>
      operation.type === 'sql',
  )
}

/** Executes operations in-process against the backend's executable schema, as the API would for a request. */
export async function createApi() {
  const pgl = postgraphile({
    extends: [createPreset(pool, createAuth(authPool), authPool)],
    plugins: [SeedClaimsPlugin],
  })
  const { schema, resolvedPreset } = await pgl.getSchemaResult()

  const execute = (
    pgSettings: PgSettings,
    document: TypedDocumentNode<unknown, never>,
    variables: unknown,
  ) =>
    grafast({
      schema,
      resolvedPreset,
      requestContext: {},
      source: sourceOf(document),
      variableValues: variables as Record<string, unknown>,
      contextValue: {
        seedPgSettings: pgSettings,
        requestOrigin: config.APP_URL,
      },
    })

  const runWith =
    (pgSettings: PgSettings): Run =>
    async (document, variables) =>
      dataOf(await execute(pgSettings, document, variables))

  /** Like `as`, but returns the SQL the operation ran, with plans when the explain debug namespace is on. */
  const explainAs =
    (actor: SeedActor) =>
    async <TData, TVariables>(
      document: TypedDocumentNode<TData, TVariables>,
      variables: TVariables,
    ) => {
      const result = await execute(userPgSettings(actor), document, variables)
      dataOf(result)
      return explainOf(result)
    }

  return {
    as: (actor: SeedActor) => runWith(userPgSettings(actor)),
    explainAs,
    asMachine: (clientId: string, permissions: readonly string[]) =>
      runWith(machinePgSettings(clientId, permissions)),
    release: () => releaseDatabase(pgl),
  }
}

export type Api = Awaited<ReturnType<typeof createApi>>
