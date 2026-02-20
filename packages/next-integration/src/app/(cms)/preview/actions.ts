'use server'

import { exampleResolvers } from '@/lib/cms/resolvers/weather'
import { createRefetchAction } from '@/lib/cms/static'

export const refetch = createRefetchAction(exampleResolvers, { fetch })
