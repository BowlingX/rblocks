import 'server-only'
import type { NamedResolver } from '@rblocks/core/cms'

import { createBuiltinResolvers } from '@rblocks/core/cms/resolvers'

import { DEFAULT_APP_ID } from './apps.js'
import { collectionQueryResolver } from './content/collection-query.js'
import { parseEnv } from './env.js'
import { serviceTokenClient } from './server.js'

/** The app's resolvers with the built-in ones fields like `asset` and `collectionQuery` depend on; pass the app's `id` when it has one. */
export function createResolvers(
  custom: readonly NamedResolver[] = [],
  { appId = DEFAULT_APP_ID }: { appId?: string } = {},
) {
  return [
    ...createBuiltinResolvers({
      tokenClient: serviceTokenClient(),
      endpoint: parseEnv().BLOCKS_GRAPHQL_URL,
    }),
    collectionQueryResolver(appId),
    ...custom,
  ]
}
