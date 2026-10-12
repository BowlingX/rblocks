'use client'

import { useCallback, useState, useTransition } from 'react'

import type { PostTeaserItem } from '@/lib/cms/blog/post'
import type { BlogPostsProps } from '@/lib/cms/schemas/blog-posts.schema'

import { PostCards } from './PostGrid'

/** Reads the posts after the listed ones, a page at a time, keeping the editor's filter. */
export function LoadMorePosts({
  refetch,
  input,
  cursor,
}: {
  refetch: BlogPostsProps['refetch']
  input: BlogPostsProps['posts']['input']
  cursor: string | null
}) {
  const [more, setMore] = useState<readonly PostTeaserItem[]>([])
  const [next, setNext] = useState(cursor)
  const [pending, startTransition] = useTransition()

  const loadNext = useCallback(() => {
    if (!next) return
    startTransition(async () => {
      const page = await refetch('posts', { ...input, after: next })
      startTransition(() => {
        setMore((loaded) => [...loaded, ...page.items])
        setNext(page.nextCursor)
      })
    })
  }, [next, input, refetch])

  return (
    <>
      {more.length > 0 ? <PostCards posts={more} className="mt-8" /> : null}
      {next ? (
        <button
          type="button"
          disabled={pending}
          onClick={loadNext}
          className="mt-10 border border-navy px-6 py-3 text-sm font-semibold tracking-wide text-navy uppercase transition-colors hover:bg-navy hover:text-sand disabled:opacity-50"
        >
          Load more
        </button>
      ) : null}
    </>
  )
}
