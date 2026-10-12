import type { ReactNode } from 'react'

import type { Page } from '@rblocks/core/content'
import type { ExternalField } from '@rblocks/core/schema'

import { type PostTeaserItem, postSummary } from '@/lib/cms/blog/post'

import { loadingPlaceholders } from '../loading-placeholders'
import { BlogPostCard, BlogPostCardSkeleton } from './BlogPostCard'

/** Post teasers in a grid, linked to their pages, followed by `children`. */
export function PostCards({
  posts,
  className,
  children,
}: {
  posts: readonly PostTeaserItem[] | undefined
  className: string
  children?: ReactNode
}) {
  return (
    <div
      className={`${className} grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-8`}
    >
      {posts?.map((post) => (
        <BlogPostCard key={post.id} {...postSummary(post)} />
      ))}
      {children}
    </div>
  )
}

/** The listed posts as teasers in a grid, with skeletons for the `expected` ones still loading. */
export function PostGrid({
  posts,
  expected,
}: {
  posts: ExternalField<Page<PostTeaserItem>, unknown>
  expected: number
}) {
  const items = posts.data?.items
  const placeholders = loadingPlaceholders(
    posts.status,
    items?.length ?? 0,
    expected,
  )
  return (
    <PostCards posts={items} className="mt-12">
      {Array.from({ length: placeholders }, (_, index) => (
        <BlogPostCardSkeleton key={index} />
      ))}
    </PostCards>
  )
}
