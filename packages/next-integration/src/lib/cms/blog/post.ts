import type { AssetDelivery } from '@rblocks/core/fields'

export interface BlogPostSummary {
  id: string
  title: string
  slug: string
  /** ISO date, `YYYY-MM-DD`. */
  date: string
  category: string | null
  cover: AssetDelivery | null
}

const DATE_FORMAT = new Intl.DateTimeFormat('en', {
  dateStyle: 'long',
  timeZone: 'UTC',
})

export const formatPostDate = (date: string) =>
  DATE_FORMAT.format(new Date(date))

export const postHref = (slug: string) => `/blog/${slug}`
