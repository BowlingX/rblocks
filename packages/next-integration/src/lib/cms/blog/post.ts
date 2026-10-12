import type { AssetDelivery, CollectionQueryItem } from '@rblocks/core/fields'

import type { collections } from '../collections'

export interface BlogPostSummary {
  id: string
  title: string
  slug: string
  /** ISO date, `YYYY-MM-DD`. */
  date: string
  /** The category below its parent, e.g. `Travel / Islands`. */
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

export const postHref = (slug: string) => `/blog/${slug}`

/** What a post teaser reads: its fields, the category with its parent and the author, and the cover and avatar shaped like props. */
export const TEASER_READ = {
  fields: ['title', 'slug', 'date', 'category', 'author', 'cover'],
  expand: ['category', 'category.parent', 'author'],
  resolve: ['cover', 'author.avatar'],
} as const

/** A post as collection fields list it for a teaser. */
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
  const parent = item.data.parent?.item?.data.name
  return parent ? `${parent} / ${item.data.name}` : item.data.name
}

function authorOf(author: TeaserData['author']) {
  const item = author?.item
  if (!item) return null
  return { name: item.data.name, avatar: item.props.avatar?.data ?? null }
}

/** A post's teaser from its read fields, its expanded category and author, and its resolved cover. */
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
