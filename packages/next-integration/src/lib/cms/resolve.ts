'use server'

import { createBuiltinResolvers } from '@rblocks/core/cms/resolvers'
import { createResolveAction } from '@rblocks/core/cms/static'

import { serverConfig } from '@/config'
import { testimonialsResolver } from '@/lib/cms/resolvers/testimonials'
import { serviceTokenClient } from '@/lib/service-token'

export const resolve = createResolveAction({
  ...createBuiltinResolvers({
    tokenClient: serviceTokenClient,
    endpoint: serverConfig.BLOCKS_GRAPHQL_URL,
  }),
  [testimonialsResolver.name]: testimonialsResolver.adapter,
})
