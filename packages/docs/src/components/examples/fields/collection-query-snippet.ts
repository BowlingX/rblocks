import { collectionQuery, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'

const categories = defineCollection({
  name: 'categories',
  titleField: 'name',
  publicRead: true,
  fields: field.object({ name: field.string() }),
})

const posts = defineCollection({
  name: 'posts',
  titleField: 'title',
  publicRead: true,
  fields: field.object({
    title: field.string({ label: 'Title', index: true }),
    date: field.date({ label: 'Date', index: true }),
    kind: field.enum({
      label: 'Kind',
      options: ['news', 'guide'],
      index: true,
    }),
    category: reference(categories, { label: 'Category', index: true }),
  }),
})

export const latestPosts = collectionQuery(posts, {
  label: 'Latest posts',
  orderBy: 'date',
  direction: 'desc',
  first: 3,
  editable: {
    where: ['category', 'kind'],
    orderBy: ['date', 'title'],
    direction: true,
    first: { max: 12 },
  },
})
