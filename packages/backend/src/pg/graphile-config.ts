import type { Pool } from 'pg'

import { PgSimplifyInflectionPreset } from '@graphile/simplify-inflection'
import { makePgService } from 'postgraphile/adaptors/pg'
import { PostGraphileAmberPreset } from 'postgraphile/presets/amber'

import { config } from '../config.js'
import { auth } from '../lib/auth.js'
import { ResolveDocumentPlugin } from './plugins/resolve-document.js'
import 'postgraphile/grafserv/hono/v4'
import 'postgraphile/grafserv/node'

import { pool } from './pool.js'

function getHeaders(requestContext: Partial<Grafast.RequestContext>) {
  const honoHeaders = requestContext.honov4?.ctx?.req.raw.headers
  if (honoHeaders) return honoHeaders

  const nodeHeaders = requestContext.node?.req.headers
  if (nodeHeaders) return new Headers(nodeHeaders as Record<string, string>)

  return null
}

export function createPreset<
  A extends { api: { getSession: (typeof auth)['api']['getSession'] } },
>(pgPool: Pool, authInstance: A): GraphileConfig.Preset {
  return {
    extends: [PostGraphileAmberPreset, PgSimplifyInflectionPreset],
    plugins: [ResolveDocumentPlugin],
    pgServices: [
      makePgService({
        pool: pgPool,
        superuserConnectionString: process.env['OWNER_DATABASE_URL'],
        schemas: ['app_public'],
      }),
    ],
    grafserv: {
      graphqlPath: '/api/graphql',
      graphiqlPath: '/api/graphiql',
      eventStreamPath: '/api/graphql/stream',
      websockets: true,
    },
    grafast: {
      explain: config.GRAPHILE_ENV === 'development',
      async context(requestContext, args) {
        const headers = getHeaders(requestContext)
        if (!headers) {
          return { pgSettings: args.contextValue?.pgSettings }
        }

        const session = await authInstance.api.getSession({ headers })
        const role = session ? config.DB_ROLE_USER : config.DB_ROLE_ANON

        return {
          pgSettings: {
            ...args.contextValue?.pgSettings,
            role,
            ...(session
              ? {
                  'jwt.claims.user_id': session.user.id,
                  'jwt.claims.email': session.user.email,
                  'jwt.claims.name': session.user.name,
                  'jwt.claims.role': session.user.role ?? 'user',
                }
              : {}),
          },
        }
      },
    },
  }
}

export const preset = createPreset(pool, auth)
