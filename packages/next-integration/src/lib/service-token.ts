import { createServiceTokenClient } from '@rblocks/core/cms/publish'

import { serverConfig } from '@/config'

const RENDER_SCOPE = 'content:read_published'

const tokenClient = createServiceTokenClient({
  authUrl: serverConfig.BLOCKS_AUTH_URL,
  graphqlUrl: serverConfig.BLOCKS_GRAPHQL_URL,
  clientId: serverConfig.BLOCKS_OAUTH_CLIENT_ID,
  clientSecret: serverConfig.BLOCKS_OAUTH_CLIENT_SECRET,
  scope: RENDER_SCOPE,
})

export function getServiceToken() {
  return tokenClient.getAccessToken()
}
