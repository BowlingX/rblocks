import type { RegistryFactoryContext } from '@rblocks/core/app'

import { defaultLocaleContext } from '@rblocks/core/app/intl/server'
import { link, reference } from '@rblocks/core/fields'
import { defineCollection, field } from '@rblocks/core/schema'

import { defaultMessages } from '@/lib/i18n'

import { asset } from './asset-metadata'
import { messages } from './collections.lang'
import { tableClasses } from './schemas/table-classes'

type Label = (key: keyof typeof messages) => string

const categoriesOf = (label: Label) =>
  defineCollection({
    name: 'categories',
    label: label('categories'),
    titleField: 'name',
    publishable: true,
    publicRead: true,
    sortable: true,
    parentField: 'parent',
    slugField: 'slug',
    fields: field.object({
      name: field.string({ label: label('name'), index: 'unique' }),
      slug: field.string({ label: label('slug') }),
      description: field
        .string({ label: label('description'), widget: 'textarea' })
        .optional(),
      parent: reference('categories', {
        label: label('parentCategory'),
        index: true,
      }),
    }),
  })

/** A tree without a manual order: items nest, and siblings keep the backend's order. */
const topicsOf = (label: Label) =>
  defineCollection({
    name: 'topics',
    label: label('topics'),
    titleField: 'name',
    publicRead: true,
    parentField: 'parent',
    fields: field.object({
      name: field.string({ label: label('name'), index: true }),
      parent: reference('topics', { label: label('parentTopic'), index: true }),
    }),
  })

const authorsOf = (label: Label) =>
  defineCollection({
    name: 'authors',
    label: label('authors'),
    titleField: 'name',
    publishable: true,
    publicRead: true,
    fields: field.object({
      name: field.string({ label: label('name'), index: 'unique' }),
      avatar: asset({ label: label('avatar') }).optional(),
    }),
  })

const postsOf = (
  label: Label,
  categories: ReturnType<typeof categoriesOf>,
  authors: ReturnType<typeof authorsOf>,
  topics: ReturnType<typeof topicsOf>,
) =>
  defineCollection({
    name: 'posts',
    label: label('posts'),
    titleField: 'title',
    previewUrl: ({ data }) =>
      data.slug ? `/blog/${encodeURIComponent(data.slug)}` : null,
    publishable: true,
    publicRead: true,
    fields: field.object({
      title: field.string({ label: label('title'), index: true }),
      slug: field.string({ label: label('slug'), index: 'unique' }),
      date: field.date({ label: label('date'), index: true }),
      featured: field.boolean({ label: label('featured'), index: true }),
      category: reference(categories, {
        label: label('category'),
        index: true,
        onDelete: 'remove',
      }),
      author: reference(authors, {
        label: label('author'),
        index: true,
        onDelete: 'remove',
      }),
      topics: reference(topics, {
        label: label('postTopics'),
        multiple: true,
        index: true,
        onDelete: 'remove',
      }),
      cover: asset({ label: label('cover') }).optional(),
      content: field.richtext({
        label: label('content'),
        tables: {},
        nodeClasses: tableClasses,
      }),
    }),
  })

const redirectsOf = (label: Label) =>
  defineCollection({
    name: 'redirects',
    label: label('redirects'),
    titleField: 'source',
    publishable: true,
    publicRead: true,
    fields: field.object({
      source: field.string({ label: label('source'), index: 'unique' }),
      target: link({ label: label('target'), index: true }),
      permanent: field.boolean({ label: label('permanent'), index: true }),
    }),
  })

/** The blog's collections with labels in the editor's language. */
export function createCollections({ intl }: RegistryFactoryContext) {
  const label: Label = (key) => intl.formatMessage(messages[key])
  const categories = categoriesOf(label)
  const authors = authorsOf(label)
  const topics = topicsOf(label)
  return {
    authors,
    categories,
    posts: postsOf(label, categories, authors, topics),
    redirects: redirectsOf(label),
    topics,
  }
}

/** The collections in the default locale, for schemas and types defined at module level. */
export const collections = createCollections(
  defaultLocaleContext(defaultMessages),
)
