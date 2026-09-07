import 'server-only'
import type { ExternalResolverRegistry } from '@rblocks/core/cms'

import { createBuiltinResolvers } from '@rblocks/core/cms/resolvers'

import { parseEnv } from './env.js'
import { serviceTokenClient } from './server.js'

export function createResolvers(
  custom: ExternalResolverRegistry = {},
): ExternalResolverRegistry {
  return {
    ...createBuiltinResolvers({
      tokenClient: serviceTokenClient(),
      endpoint: parseEnv().BLOCKS_GRAPHQL_URL,
    }),
    ...custom,
  }
}
