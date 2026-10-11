import { collectionLookup } from '@rblocks/core/content'
import { link } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'

import { asset } from './asset-metadata'

const categories = defineCollection({
  name: 'categories',
  label: 'Categories',
  titleField: 'name',
  publishable: true,
  publicRead: true,
  sortable: true,
  fields: field.object({
    name: field.string({ label: 'Name', index: 'unique' }),
    description: field
      .string({ label: 'Description', widget: 'textarea' })
      .optional(),
  }),
})

const posts = defineCollection({
  name: 'posts',
  label: 'Blog posts',
  titleField: 'title',
  publishable: true,
  publicRead: true,
  fields: field.object({
    title: field.string({ label: 'Title', index: true }),
    slug: field.string({ label: 'Slug', index: 'unique' }),
    date: field.date({ label: 'Date', index: true }),
    featured: field.boolean({ label: 'Featured', index: true }),
    category: field
      .lookup(collectionLookup(categories, { mode: 'list' }), {
        label: 'Category',
        index: true,
      })
      .optional(),
    cover: asset({ label: 'Cover image' }).optional(),
    content: field.richtext({ label: 'Content' }),
  }),
})

const redirects = defineCollection({
  name: 'redirects',
  label: 'Redirects',
  titleField: 'source',
  publishable: true,
  publicRead: true,
  fields: field.object({
    source: field.string({ label: 'From', index: 'unique' }),
    target: link({ label: 'To', index: true }),
    permanent: field.boolean({ label: 'Permanent', index: true }),
  }),
})

export const collections = { categories, posts, redirects }
