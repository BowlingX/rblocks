import 'server-only'
import type { NamedResolver } from '@rblocks/core/cms'

import { createBuiltinResolvers } from '@rblocks/core/cms/resolvers'

import { parseEnv } from './env.js'
import { serviceTokenClient } from './server.js'

/** The app's resolvers with the built-in ones fields like `asset` depend on. */
export function createResolvers(custom: readonly NamedResolver[] = []) {
  return [
    ...createBuiltinResolvers({
      tokenClient: serviceTokenClient(),
      endpoint: parseEnv().BLOCKS_GRAPHQL_URL,
    }),
    ...custom,
  ]
}
