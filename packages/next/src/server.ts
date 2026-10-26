import 'server-only'
import type { OAuthTokenClient } from '@rblocks/core/cms/publish'
import type { TokenCache } from '@rblocks/core/internal/utils/cached-token-client.js'

import { createServiceTokenClient } from '@rblocks/core/cms/publish'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { processShared } from '@rblocks/core/internal/utils/process-shared.js'

import { parseEnv } from './env.js'

const RENDER_SCOPE = 'content:read_published'
const DRAFT_SCOPE = 'content:read'
const SCHEMA_SYNC_SCOPE = 'schema:sync'

const tokenClients = new WeakMap<TokenCache, OAuthTokenClient>()

function scopedTokenClient(scope: string) {
  const env = parseEnv()
  const client = {
    authUrl: env.BLOCKS_AUTH_URL,
    graphqlUrl: env.BLOCKS_GRAPHQL_URL,
    resource: env.BLOCKS_BASE_URL,
    clientId: env.BLOCKS_OAUTH_CLIENT_ID,
    scope,
  }
  const cache = processShared('token-cache', client, (): TokenCache => ({
    issued: null,
  }))
  return getOrCreate(tokenClients, cache, () =>
    createServiceTokenClient({
      ...client,
      clientSecret: env.BLOCKS_OAUTH_CLIENT_SECRET,
      fetchFn: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
      cache,
    }),
  )
}

export function serviceTokenClient() {
  return scopedTokenClient(RENDER_SCOPE)
}

/** Reads drafts for preview requests only; published and cached paths use `serviceTokenClient`. */
export function draftTokenClient() {
  return scopedTokenClient(DRAFT_SCOPE)
}

export function schemaSyncTokenClient() {
  return scopedTokenClient(SCHEMA_SYNC_SCOPE)
}
