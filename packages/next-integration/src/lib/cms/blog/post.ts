import type { AssetDelivery, CollectionQueryItem } from '@rblocks/core/fields'

import type { collections } from '../collections'

export interface BlogPostSummary {
  id: string
  title: string
  slug: string
  /** ISO date, `YYYY-MM-DD`. */
  date: string
  /** Category path, e.g. `Travel / Islands`. */
  category: string | null
  author: { name: string; avatar: AssetDelivery | null } | null
  cover: AssetDelivery | null
}

const DATE_FORMAT = new Intl.DateTimeFormat('en', {
  dateStyle: 'long',
  timeZone: 'UTC',
})

export const formatPostDate = (date: string) =>
  DATE_FORMAT.format(new Date(date))

export const postHref = (slug: string) => `/blog/${encodeURIComponent(slug)}`

export const TEASER_READ = {
  fields: ['title', 'slug', 'date', 'category', 'author', 'cover'],
  expand: [
    { path: 'category', fields: ['name'] },
    'category.$ancestors',
    { path: 'author', fields: ['name', 'avatar'] },
  ],
  resolve: ['cover', 'author.avatar'],
} as const

export type PostTeaserItem = CollectionQueryItem<
  typeof collections.posts,
  (typeof TEASER_READ.fields)[number],
  (typeof TEASER_READ.expand)[number],
  (typeof TEASER_READ.resolve)[number]
>

type TeaserData = PostTeaserItem['data']

function categoryPath(category: TeaserData['category']) {
  const item = category?.item
  if (!item) return null
  return [...item.ancestors, item].map(({ data }) => data.name).join(' / ')
}

function authorOf(author: TeaserData['author']) {
  const item = author?.item
  if (!item) return null
  return { name: item.data.name, avatar: item.props.avatar?.data ?? null }
}

export function postSummary(post: PostTeaserItem): BlogPostSummary {
  return {
    id: post.id,
    title: post.data.title,
    slug: post.data.slug,
    date: post.data.date,
    category: categoryPath(post.data.category),
    author: authorOf(post.data.author),
    cover: post.props.cover?.data ?? null,
  }
}
