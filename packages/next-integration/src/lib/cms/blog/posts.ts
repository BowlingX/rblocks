import type { ExpandedItem } from '@rblocks/core/content'

import type { BlogPostSummary } from './post'

import { collections } from '../collections'
import { content } from '../content'

type Posts = typeof collections.posts

const { posts } = content.collections

const SUMMARY_FIELDS = ['title', 'slug', 'date', 'category', 'cover'] as const

type SummaryField = (typeof SUMMARY_FIELDS)[number]

type SummaryItem = ExpandedItem<Posts, SummaryField, 'category'>

async function summaries(list: readonly SummaryItem[]) {
  const resolved = await posts.resolve(list, ['cover'])
  return new Map(
    list.map((post, index): [string, BlogPostSummary] => [
      post.id,
      {
        id: post.id,
        title: post.data.title,
        slug: post.data.slug,
        date: post.data.date,
        category: post.data.category?.item?.data.name ?? null,
        cover: resolved[index]?.props.cover?.data ?? null,
      },
    ]),
  )
}

export interface PostsRequest {
  category: string | null
  limit: number
}

/** The newest live posts for each request with their categories, optionally of one category; covers resolve once for all of them. */
export async function latestPosts(requests: readonly PostsRequest[]) {
  'use cache'
  const pages = await Promise.all(
    requests.map(({ category, limit }) =>
      posts.find({
        where: category ? { category } : {},
        orderBy: 'date',
        direction: 'desc',
        first: limit,
        fields: SUMMARY_FIELDS,
        expand: ['category'],
      }),
    ),
  )
  const unique = new Map(
    pages.flatMap((page) => page.items).map((item) => [item.id, item]),
  )
  const byId = await summaries([...unique.values()])
  return pages.map((page) =>
    page.items.flatMap((item) => byId.get(item.id) ?? []),
  )
}

/** The live post with the slug, its summary and rendered body; null when there is none. */
export async function blogPost(slug: string) {
  'use cache'
  const found = await posts.findOne({ where: { slug }, expand: ['category'] })
  if (!found) return null
  const [byId, [resolved]] = await Promise.all([
    summaries([found]),
    posts.resolve([found], ['content']),
  ])
  const summary = byId.get(found.id)
  return summary && resolved
    ? { ...summary, content: resolved.props.content }
    : null
}
