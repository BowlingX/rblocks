'use server'

import { createResolveAction } from '@rblocks/core/cms/static'
import { createResolvers } from '@rblocks/next'

export const resolve = createResolveAction(createResolvers())
