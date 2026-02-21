'use server'

import { exampleResolvers } from '@/lib/cms/resolvers/weather'
import { createResolveAction } from '@/lib/cms/static'

export const resolve = createResolveAction(exampleResolvers, { fetch })
