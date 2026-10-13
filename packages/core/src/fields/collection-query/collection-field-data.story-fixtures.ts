import { generateNKeysBetween } from 'fractional-indexing'
import { expect, waitFor, within } from 'storybook/test'

import {
  collectionStoryHandlers,
  seedTopics,
  storyCollections,
  storyItem,
} from '#cms/collections/__fixtures__/collection-story-mocks.js'
import { itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

const topics = defineCollection({
  ...storyCollections.topics,
  publicRead: true,
})

const authors = defineCollection({
  name: 'authors',
  label: 'Authors',
  titleField: 'name',
  publicRead: true,
  fields: field.object({ name: field.string({ label: 'Name' }) }),
})

const articles = defineCollection({
  name: 'articles',
  label: 'Articles',
  titleField: 'title',
  publicRead: true,
  sortable: true,
  fields: field.object({
    title: field.string({ label: 'Title', index: true }),
    kind: field.enum({
      label: 'Kind',
      options: [
        { value: 'news', label: 'News' },
        { value: 'guide', label: 'Guide' },
        { value: 'review', label: 'Review' },
      ],
      index: true,
    }),
    featured: field.boolean({ label: 'Featured', index: true }),
    author: reference(authors, { label: 'Author', index: true }),
    topic: reference(topics, { label: 'Topic', index: true }),
  }),
})

/** Articles with a flat author and a tree topic, for collection field stories. */
export const fieldCollections = { articles, authors, topics }

const uuidOf = (kind: number) => (index: number) =>
  `00000000-0000-7000-8000-${String(kind).padStart(4, '0')}${String(index).padStart(8, '0')}`

export const topicId = uuidOf(1)
export const authorId = uuidOf(2)
export const articleId = uuidOf(3)

const ARTICLE_KEYS = generateNKeysBetween(null, null, 12)
const KINDS = ['news', 'guide', 'review']

const articleItems = () =>
  ARTICLE_KEYS.map((key, index) =>
    storyItem(
      'articles',
      index,
      {
        title: `Article ${String(index + 1).padStart(2, '0')}`,
        kind: KINDS[index % KINDS.length],
        featured: index % 4 === 0,
        author: itemReference('authors', authorId(index % 3)),
        topic: itemReference('topics', topicId(1 + (index % 5))),
      },
      key,
      articleId(index),
    ),
  )

/** The topic tree (A > A1, A2 > A2x, A3; B), three authors and twelve articles. */
export function seedArticleItems() {
  return [
    ...seedTopics(topicId),
    ...['Ada', 'Grace', 'Linus'].map((name, index) =>
      storyItem('authors', index, { name }, null, authorId(index)),
    ),
    ...articleItems(),
  ]
}

/** The mocked backend over `seedArticleItems()`. */
export const collectionFieldHandlers = () =>
  collectionStoryHandlers(seedArticleItems(), { collections: fieldCollections })

/** Waits until the resolved list of a field shows exactly `titles`. */
export const expectResolvedItems = (
  canvasElement: HTMLElement,
  key: string,
  titles: string[],
) =>
  waitFor(
    () => {
      const list = within(canvasElement).getByTestId(`items-${key}`)
      expect(
        within(list)
          .queryAllByRole('listitem')
          .map((item) => item.textContent),
      ).toEqual(titles)
    },
    { timeout: 5000 },
  )
