'use server'

import { createResolveAction } from '@rblocks/core/cms/static'

import { clockResolvers } from '@/lib/cms/resolvers/clock'
import { imageMetaResolvers } from '@/lib/cms/resolvers/image-meta'
import { productResolvers } from '@/lib/cms/resolvers/products'
import { exampleResolvers } from '@/lib/cms/resolvers/weather'

export const resolve = createResolveAction({
  ...exampleResolvers,
  ...productResolvers,
  ...imageMetaResolvers,
  ...clockResolvers,
})
