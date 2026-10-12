import type { FeaturedPostsProps } from '@/lib/cms/schemas/featured-posts.schema'

import { PostGrid } from '../blog-posts/PostGrid'
import { usePaddingStyle } from '../use-padding-style'

/** Posts editors picked, in their order, as linked cards. */
export function FeaturedPosts({
  title,
  posts,
  paddingTop,
  paddingBottom,
}: FeaturedPostsProps) {
  const paddingStyle = usePaddingStyle(paddingTop, paddingBottom)

  return (
    <section className="bg-white" style={paddingStyle}>
      <div className="mx-auto max-w-7xl px-8">
        {title}
        <PostGrid posts={posts} expected={posts.input.items.length} />
      </div>
    </section>
  )
}
