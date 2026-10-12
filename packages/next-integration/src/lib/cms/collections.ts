import { link, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'

import { asset } from './asset-metadata'

const categories = defineCollection({
  name: 'categories',
  label: 'Categories',
  titleField: 'name',
  publishable: true,
  publicRead: true,
  sortable: true,
  parentField: 'parent',
  slugField: 'slug',
  fields: field.object({
    name: field.string({ label: 'Name', index: 'unique' }),
    slug: field.string({ label: 'Slug' }),
    description: field
      .string({ label: 'Description', widget: 'textarea' })
      .optional(),
    parent: reference('categories', { label: 'Parent category', index: true }),
  }),
})

const authors = defineCollection({
  name: 'authors',
  label: 'Authors',
  titleField: 'name',
  publishable: true,
  publicRead: true,
  fields: field.object({
    name: field.string({ label: 'Name', index: 'unique' }),
    avatar: asset({ label: 'Avatar' }).optional(),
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
    category: reference(categories, {
      label: 'Category',
      index: true,
      onDelete: 'remove',
    }),
    author: reference(authors, {
      label: 'Author',
      index: true,
      onDelete: 'remove',
    }),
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

export const collections = { authors, categories, posts, redirects }
