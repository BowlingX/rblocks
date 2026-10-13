import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { itemReference } from '#fields/reference/helpers.js'
import { field } from '#schema/fields/index.js'

import {
  authorId,
  fieldCollections,
  collectionFieldHandlers,
  expectResolvedItems,
  topicId,
} from './collection-field-data.story-fixtures.js'
import { CollectionFieldsStory } from './collection-fields.story-fixtures.jsx'
import { collectionPick } from './collection-pick.js'
import { collectionQuery } from './collection-query.js'

const { articles, topics } = fieldCollections

/** `collectionQuery(collection, options)`: a page of items as a component prop; editors change only what `editable` allows. */
const meta = preview.meta({
  title: 'Fields/Collections/Query',
  parameters: { layout: 'padded' },
  beforeEach({ msw }) {
    msw.use(...collectionFieldHandlers())
  },
})

const fixedProps = field.object({
  articles: collectionQuery(articles, {
    label: 'Featured articles',
    where: { featured: true },
    orderBy: 'title',
    first: 5,
  }),
})

/** `where`, `orderBy` and `first` fix the query; editors see no controls, only the refresh. */
export const FixedQuery = meta.story({
  render: () => <CollectionFieldsStory props={fixedProps} />,
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'articles', [
      'Article 01',
      'Article 05',
      'Article 09',
    ])
  },
})

const byAuthorProps = field.object({
  articles: collectionQuery(articles, {
    label: 'Articles',
    editable: { where: ['author'] },
  }),
})

/** An indexed reference in `editable.where` filters with the item picker, matching any picked item. */
export const FilterByReference = meta.story({
  render: () => (
    <CollectionFieldsStory
      props={byAuthorProps}
      initial={{
        articles: {
          where: {
            author: [0, 1].map((n) => itemReference('authors', authorId(n))),
          },
        },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'articles', [
      'Article 01',
      'Article 02',
      'Article 04',
      'Article 05',
      'Article 07',
      'Article 08',
      'Article 10',
      'Article 11',
    ])
  },
})

const withinProps = field.object({
  articles: collectionQuery(articles, {
    label: 'Articles',
    first: 12,
    editable: { where: ['topic'] },
  }),
})

/** A reference into a tree adds "Include items below": on, it matches the chosen topic and everything under it. */
export const FilterWithinTree = meta.story({
  render: () => (
    <CollectionFieldsStory
      props={withinProps}
      initial={{
        articles: { where: { topic: [itemReference('topics', topicId(0))] } },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expectResolvedItems(canvasElement, 'articles', [
      'Article 01',
      'Article 02',
      'Article 03',
      'Article 04',
      'Article 06',
      'Article 07',
      'Article 08',
      'Article 09',
      'Article 11',
      'Article 12',
    ])
    await userEvent.click(
      canvas.getByRole('button', { name: /include items below/iu }),
    )
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await body.findByRole('switch', { name: 'Topic' }))
    await expectResolvedItems(canvasElement, 'articles', [])
  },
})

const optionProps = field.object({
  articles: collectionQuery(articles, {
    label: 'Articles',
    editable: { where: ['kind', 'featured'] },
  }),
})

/** Option fields filter with a select, booleans with a switch. */
export const FilterByOptionAndFlag = meta.story({
  render: () => (
    <CollectionFieldsStory
      props={optionProps}
      initial={{ articles: { where: { kind: 'guide' } } }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'articles', [
      'Article 02',
      'Article 05',
      'Article 08',
      'Article 11',
    ])
  },
})

const orderProps = field.object({
  articles: collectionQuery(articles, {
    label: 'Articles',
    editable: {
      orderBy: ['$createdAt', '$order', 'title'],
      direction: true,
      first: { max: 12 },
    },
  }),
  topics: collectionQuery(topics, {
    label: 'Topics',
    editable: { orderBy: ['$tree'] },
  }),
})

/** Editable order offers system sorts (creation, manual order in sortable collections, tree order in trees) and sortable fields, plus direction and count. */
export const OrderDirectionCount = meta.story({
  render: () => (
    <CollectionFieldsStory
      props={orderProps}
      initial={{
        articles: { orderBy: 'title', direction: 'desc', first: 3 },
        topics: { orderBy: '$tree' },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'articles', [
      'Article 12',
      'Article 11',
      'Article 10',
    ])
    await expectResolvedItems(canvasElement, 'topics', [
      'Topic A',
      'Topic A1',
      'Topic A2',
      'Topic A2x',
      'Topic A3',
      'Topic B',
    ])
  },
})

const allProps = field.object({
  articles: collectionQuery(articles, {
    label: 'Articles',
    editable: {
      where: ['kind', 'topic'],
      orderBy: ['$createdAt', 'title'],
      direction: true,
      first: { max: 12 },
    },
  }),
  picked: collectionPick(articles, { label: 'Picked articles', max: 3 }),
})

/** The generated controls follow the editor's language; exports keep English. */
export const GermanLabels = meta.story({
  globals: { locale: 'de' },
  render: () => (
    <CollectionFieldsStory
      props={allProps}
      initial={{ articles: { orderBy: '$createdAt', direction: 'asc' } }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await Promise.all(
      [
        'Filter',
        'Unterelemente einbeziehen',
        'Reihenfolge',
        'Richtung',
        'Anzahl der Einträge',
        'Einträge',
      ].map(async (label) => {
        await expect(await canvas.findByText(label)).toBeInTheDocument()
      }),
    )
    expect(canvas.getByText('Erstellt')).toBeInTheDocument()
    expect(canvas.getByText('Aufsteigend')).toBeInTheDocument()
  },
})
