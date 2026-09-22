import type { Context } from 'hono'

import { type AuthzErrorKind, classifyAuthzPgError } from '@rblocks/core/errors'

import type { AuthApi } from '#lib/auth.js'
import type { WithAppPgClient } from '#pg/with-app-pg-client.js'

import { sessionPgSettings } from '#pg/pg-settings.js'

export interface SessionAuth {
  api: Pick<AuthApi, 'getSession'>
}

type LookupFailure = 'not_found' | AuthzErrorKind

/** First row of a query run as the request's session; authorization failures come back as their kind. */
export async function sessionLookup<Row>(
  auth: SessionAuth,
  withAppPgClient: WithAppPgClient,
  headers: Headers,
  query: { text: string; values: unknown[] },
): Promise<Row | LookupFailure> {
  const pgSettings = await sessionPgSettings(headers, auth)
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

const LOOKUP_FAILURE = {
  unauthenticated: ['Unauthorized', 401],
  forbidden: ['Forbidden', 403],
  not_found: ['Not Found', 404],
} as const

export function lookupFailureResponse(c: Context, kind: LookupFailure) {
  const [text, status] = LOOKUP_FAILURE[kind]
  return c.text(text, status)
}
