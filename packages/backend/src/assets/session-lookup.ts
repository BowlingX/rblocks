import type { Context } from 'hono'
import type { Pool } from 'pg'

import { type AuthzErrorKind, classifyAuthzPgError } from '@rblocks/core/errors'

import type { AuthApi } from '#lib/auth.js'
import type { CredentialRequest } from '#pg/access-token.js'
import type { AppPgSettings } from '#pg/types.js'
import type { WithAppPgClient } from '#pg/with-app-pg-client.js'

import { UnauthenticatedError } from '#lib/graphql-errors.js'
import {
  type CredentialAuth,
  requestPgSettings,
  sessionPgSettings,
} from '#pg/pg-settings.js'

export interface SessionAuth {
  api: Pick<AuthApi, 'getSession'>
}

export interface CredentialSource {
  auth: CredentialAuth
  pool: Pool
}

interface LookupQuery {
  text: string
  values: unknown[]
}

type LookupFailure = 'not_found' | AuthzErrorKind

async function lookupAs<Row>(
  pgSettings: AppPgSettings | null,
  withAppPgClient: WithAppPgClient,
  query: LookupQuery,
): Promise<Row | LookupFailure> {
  if (!pgSettings) return 'unauthenticated'

  try {
    const { rows } = await withAppPgClient(pgSettings, (client) =>
      client.query<Row>(query),
    )
    return rows[0] ?? 'not_found'
  } catch (error) {
    const { code, message } = error as { code?: string; message?: string }
    const kind = classifyAuthzPgError(code, message)
    if (kind) return kind
    throw error
  }
}

/** First row of a query run as the request's session; authorization failures come back as their kind. */
export async function sessionLookup<Row>(
  auth: SessionAuth,
  withAppPgClient: WithAppPgClient,
  headers: Headers,
  query: LookupQuery,
): Promise<Row | LookupFailure> {
  return lookupAs<Row>(
    await sessionPgSettings(headers, auth),
    withAppPgClient,
    query,
  )
}

/** `sessionLookup` for a request that may present an access token in place of the session cookie, as GraphQL requests do. */
export async function credentialLookup<Row>(
  { auth, pool }: CredentialSource,
  withAppPgClient: WithAppPgClient,
  request: CredentialRequest,
  query: LookupQuery,
): Promise<Row | LookupFailure> {
  const pgSettings = await requestPgSettings(request, auth, pool).catch(
    (error: unknown) => {
      if (error instanceof UnauthenticatedError) return null
      throw error
    },
  )
  return lookupAs<Row>(pgSettings, withAppPgClient, query)
}

const LOOKUP_FAILURE = {
  unauthenticated: ['Unauthorized', 401],
  forbidden: ['Forbidden', 403],
  not_found: ['Not Found', 404],
} as const

export function lookupFailureResponse(c: Context, kind: LookupFailure) {
  const [text, status] = LOOKUP_FAILURE[kind]
  return c.text(text, status)
}
