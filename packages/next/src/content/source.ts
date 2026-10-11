import type { ContentSource } from '@rblocks/core/content'

import { parseEnv } from '../env.js'
import { serviceTokenClient } from '../server.js'

/** The backend as the app's machine client reads it: published content only. */
export const publishedContentSource: ContentSource = {
  get endpoint() {
    return parseEnv().BLOCKS_GRAPHQL_URL
  },
  tokens: {
    getAccessToken: () => serviceTokenClient().getAccessToken(),
    invalidate: () => serviceTokenClient().invalidate(),
  },
}
