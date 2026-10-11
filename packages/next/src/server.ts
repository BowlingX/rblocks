import 'server-only'
import type { OAuthTokenClient } from '@rblocks/core/cms/publish'

import { createServiceTokenClient } from '@rblocks/core/cms/publish'

import { parseEnv } from './env.js'

const RENDER_SCOPE = 'content:read_published'
const SCHEMA_SYNC_SCOPE = 'schema:sync'

const tokenClients = new Map<string, OAuthTokenClient>()

function scopedTokenClient(scope: string) {
  const existing = tokenClients.get(scope)
  if (existing) return existing
  const env = parseEnv()
  const client = createServiceTokenClient({
    authUrl: env.BLOCKS_AUTH_URL,
    graphqlUrl: env.BLOCKS_GRAPHQL_URL,
    clientId: env.BLOCKS_OAUTH_CLIENT_ID,
    clientSecret: env.BLOCKS_OAUTH_CLIENT_SECRET,
    scope,
    fetchFn: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
  })
  tokenClients.set(scope, client)
  return client
}

export function serviceTokenClient() {
  return scopedTokenClient(RENDER_SCOPE)
}

export function schemaSyncTokenClient() {
  return scopedTokenClient(SCHEMA_SYNC_SCOPE)
}
