import type { HttpContentSource } from '@rblocks/core/content'

import { parseEnv } from '../env.js'
import { serviceTokenClient } from '../server.js'

export const publishedContentSource: HttpContentSource = {
  get endpoint() {
    return parseEnv().BLOCKS_GRAPHQL_URL
  },
  tokens: {
    getAccessToken: () => serviceTokenClient().getAccessToken(),
    invalidate: (refused) => serviceTokenClient().invalidate(refused),
  },
}
