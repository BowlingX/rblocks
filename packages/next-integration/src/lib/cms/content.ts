import { getContentApi } from '@rblocks/next/content'

import { app } from '@/rblocks'

/** Call outside a cache boundary so draft credentials stay request-local. */
export const getContent = () => getContentApi(app)
