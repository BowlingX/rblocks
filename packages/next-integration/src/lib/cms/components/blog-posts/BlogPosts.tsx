import type { BlogPostsProps } from '@/lib/cms/schemas/blog-posts.schema'

import { Eyebrow } from '../Eyebrow'
import { loadingPlaceholders } from '../loading-placeholders'
import { usePaddingStyle } from '../use-padding-style'
import { BlogPostCard, BlogPostCardSkeleton } from './BlogPostCard'

function NoPosts({ status, data }: BlogPostsProps['posts']) {
  if (status !== 'resolved' || data?.length) return null
  return <p className="mt-8 text-navy/60">No posts published yet.</p>
}

/** The newest posts of the journal, optionally of one category, as linked cards. */
export function BlogPosts({
  eyebrow,
  title,
  posts,
  paddingTop,
  paddingBottom,
}: BlogPostsProps) {
  const paddingStyle = usePaddingStyle(paddingTop, paddingBottom)
  const items = posts.data ?? []
  const placeholders = loadingPlaceholders(posts, posts.input.limit)

  return (
    <section className="bg-sand" style={paddingStyle}>
      <div className="mx-auto max-w-7xl px-8">
        <Eyebrow>{eyebrow}</Eyebrow>
        <div className="mt-3.5">{title}</div>
        <div className="mt-12 grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-8">
          {items.map((post) => (
            <BlogPostCard key={post.id} {...post} />
          ))}
          {Array.from({ length: placeholders }, (_, index) => (
            <BlogPostCardSkeleton key={index} />
          ))}
        </div>
        <NoPosts {...posts} />
      </div>
    </section>
  )
}
