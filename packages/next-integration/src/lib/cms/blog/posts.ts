import type { CollectionItem } from '@rblocks/core/content'

import { collectionCacheTag } from '@rblocks/core/content'
import { cacheTag } from 'next/cache'

import type { BlogPostSummary } from './post'

import { collections } from '../collections'
import { content } from '../content'

type Posts = typeof collections.posts

const { posts, categories } = content.collections

function tagPosts() {
  cacheTag(collectionCacheTag('posts'), collectionCacheTag('categories'))
}

async function categoryNames(list: readonly CollectionItem<Posts>[]) {
  const ids = [...new Set(list.flatMap((post) => post.data.category?.id ?? []))]
  if (ids.length === 0) return new Map<string, string>()
  const { items } = await categories.find({
    where: { $id: { in: ids } },
    first: ids.length,
  })
  return new Map(items.map((item) => [item.id, item.data.name]))
}

const categoryName = (
  names: Map<string, string>,
  post: CollectionItem<Posts>,
) => (post.data.category && names.get(post.data.category.id)) ?? null

async function summaries(list: readonly CollectionItem<Posts>[]) {
  const [names, resolved] = await Promise.all([
    categoryNames(list),
    posts.resolve(list, ['cover']),
  ])
  return new Map(
    resolved.map((post): [string, BlogPostSummary] => [
      post.id,
      {
        id: post.id,
        title: post.data.title,
        slug: post.data.slug,
        date: post.data.date,
        category: categoryName(names, post),
        cover: post.props.cover?.data ?? null,
      },
    ]),
  )
}

export interface PostsRequest {
  category: string | null
  limit: number
}

/** The newest live posts for each request, optionally of one category; categories and covers resolve once for all of them. */
export async function latestPosts(requests: readonly PostsRequest[]) {
  'use cache'
  tagPosts()
  const pages = await Promise.all(
    requests.map(({ category, limit }) =>
      posts.find({
        where: category ? { category } : {},
        orderBy: 'date',
        direction: 'desc',
        first: limit,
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
  tagPosts()
  const found = await posts.findOne({ where: { slug } })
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

/** Slugs of all live posts, for prerendering. */
export async function postSlugs() {
  const slugs: string[] = []
  for await (const post of posts) slugs.push(post.data.slug)
  return slugs
}
