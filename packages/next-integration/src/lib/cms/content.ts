import { createContentApi } from '@rblocks/next/content'

import { collections } from './collections'

/** From the collections alone: the app imports the resolvers that read content. */
export const content = createContentApi({ collections })
