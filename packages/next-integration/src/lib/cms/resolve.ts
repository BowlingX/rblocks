'use server'

import { createResolveAction } from '@rblocks/core/cms/static'
import { createResolvers } from '@rblocks/next'

import { blogPostsResolver } from '@/lib/cms/resolvers/blog-posts'
import { offerDetailsResolver } from '@/lib/cms/resolvers/offer-details'
import { testimonialsResolver } from '@/lib/cms/resolvers/testimonials'

export const resolve = createResolveAction(
  createResolvers([
    testimonialsResolver,
    offerDetailsResolver,
    blogPostsResolver,
  ]),
)
