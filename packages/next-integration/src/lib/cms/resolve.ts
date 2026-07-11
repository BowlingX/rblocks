'use server'

import { createBuiltinResolvers } from '@rblocks/core/cms/resolvers'
import { createResolveAction } from '@rblocks/core/cms/static'

import { serverConfig } from '@/config'
import { clockResolvers } from '@/lib/cms/resolvers/clock'
import { imageMetaResolvers } from '@/lib/cms/resolvers/image-meta'
import { productResolvers } from '@/lib/cms/resolvers/products'
import { exampleResolvers } from '@/lib/cms/resolvers/weather'
import { serviceTokenClient } from '@/lib/service-token'

export const resolve = createResolveAction({
  ...exampleResolvers,
  ...productResolvers,
  ...imageMetaResolvers,
  ...clockResolvers,
  ...createBuiltinResolvers({
    tokenClient: serviceTokenClient,
    endpoint: serverConfig.BLOCKS_GRAPHQL_URL,
  }),
})
