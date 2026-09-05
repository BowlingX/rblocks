import 'server-only'
import type { OAuthTokenClient } from '@rblocks/core/cms/publish'

import { createServiceTokenClient } from '@rblocks/core/cms/publish'

import { parseEnv } from './env.js'

const RENDER_SCOPE = 'content:read_published'

let tokenClient: OAuthTokenClient | undefined

export function serviceTokenClient() {
  const env = parseEnv()
  const client =
    tokenClient ??
    createServiceTokenClient({
      authUrl: env.BLOCKS_AUTH_URL,
      graphqlUrl: env.BLOCKS_GRAPHQL_URL,
      clientId: env.BLOCKS_OAUTH_CLIENT_ID,
      clientSecret: env.BLOCKS_OAUTH_CLIENT_SECRET,
      scope: RENDER_SCOPE,
      fetchFn: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
    })
  tokenClient = client
  return client
}
