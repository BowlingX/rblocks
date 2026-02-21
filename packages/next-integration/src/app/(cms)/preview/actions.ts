'use server'

import { productResolvers } from '@/lib/cms/resolvers/products'
import { exampleResolvers } from '@/lib/cms/resolvers/weather'
import { createResolveAction } from '@/lib/cms/static'

export const resolve = createResolveAction({
  ...exampleResolvers,
  ...productResolvers,
})
