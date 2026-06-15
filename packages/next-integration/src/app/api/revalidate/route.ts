import { createRevalidateRouteHandler } from '@rblocks/core/cms/cache-invalidation'
import { revalidateTag } from 'next/cache'

import { serverConfig } from '@/config.js'

const PUBLISH_PROFILE = 'default'

export const POST = createRevalidateRouteHandler({
  secret: serverConfig.BLOCKS_REVALIDATE_SECRET,
  revalidate: (tag) => revalidateTag(tag, PUBLISH_PROFILE),
})
