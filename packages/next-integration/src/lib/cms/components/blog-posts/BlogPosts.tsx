import {
  BLOG_POSTS_DEFAULT_COUNT,
  type BlogPostsProps,
} from '@/lib/cms/schemas/blog-posts.schema'

import { Eyebrow } from '../Eyebrow'
import { usePaddingStyle } from '../use-padding-style'
import { LoadMorePosts } from './LoadMorePosts'
import { PostGrid } from './PostGrid'

function NoPosts({ status, data }: BlogPostsProps['posts']) {
  if (status !== 'resolved' || data?.items.length) return null
  return <p className="mt-8 text-navy/60">No posts published yet.</p>
}

/** The newest posts of the journal, optionally of one category, as linked cards. */
export function BlogPosts({
  eyebrow,
  title,
  posts,
  refetch,
  paddingTop,
  paddingBottom,
}: BlogPostsProps) {
  const paddingStyle = usePaddingStyle(paddingTop, paddingBottom)

  return (
    <section className="bg-sand" style={paddingStyle}>
      <div className="mx-auto max-w-7xl px-8">
        <Eyebrow>{eyebrow}</Eyebrow>
        <div className="mt-3.5">{title}</div>
        <PostGrid
          posts={posts}
          expected={posts.input.first ?? BLOG_POSTS_DEFAULT_COUNT}
        />
        <LoadMorePosts
          refetch={refetch}
          input={posts.input}
          cursor={posts.data?.nextCursor ?? null}
        />
        <NoPosts {...posts} />
      </div>
    </section>
  )
}
