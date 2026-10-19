import 'server-only'
import type { OAuthTokenClient } from '@rblocks/core/cms/publish'

import { createServiceTokenClient } from '@rblocks/core/cms/publish'

import { getOrCreate } from '#memo.js'

import { parseEnv } from './env.js'

const RENDER_SCOPE = 'content:read_published'
const DRAFT_SCOPE = 'content:read'
const SCHEMA_SYNC_SCOPE = 'schema:sync'

const tokenClients = new Map<string, OAuthTokenClient>()

function scopedTokenClient(scope: string) {
  return getOrCreate(tokenClients, scope, () => {
    const env = parseEnv()
    return createServiceTokenClient({
      authUrl: env.BLOCKS_AUTH_URL,
      graphqlUrl: env.BLOCKS_GRAPHQL_URL,
      clientId: env.BLOCKS_OAUTH_CLIENT_ID,
      clientSecret: env.BLOCKS_OAUTH_CLIENT_SECRET,
      scope,
      fetchFn: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
    })
  })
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
