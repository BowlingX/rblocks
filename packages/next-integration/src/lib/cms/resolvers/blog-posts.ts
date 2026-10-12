import { defineResolver } from '@rblocks/core/schema'

import { latestPosts } from '../blog/posts'
import { blogPostsInput } from '../schemas/blog-posts.schema'

export const blogPostsResolver = defineResolver(blogPostsInput, {
  load: (inputs) =>
    latestPosts(
      inputs.map(({ category, limit }) => ({
        category: category?.id ?? null,
        limit,
      })),
    ),
})
