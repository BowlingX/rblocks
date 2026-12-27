import type { WorkspaceConfigValue } from '@rblocks/core/internal/app/workspace-config.jsx'

import {
  asset,
  assetMarker,
  itemReference,
  reference,
} from '@rblocks/core/fields'
import { itemTitle } from '@rblocks/core/internal/cms/collections/item-title.js'
import {
  CollectionCountsQuery,
  CollectionGridItemsQuery,
  CollectionItemQuery,
  ItemReferenceOptionsQuery,
} from '@rblocks/core/internal/cms/collections/operations.js'
import {
  PublishChangedSubscription,
  PublishOperationChangedSubscription,
} from '@rblocks/core/internal/cms/publish/operations.js'
import { ContentCollectionChangedSubscription } from '@rblocks/core/internal/content/collections/operations.js'
import { defineCollection, field } from '@rblocks/core/schema'

import { BLOG_IMAGES } from '../cms-mock/blog-assets'
import { mockOperation } from '../cms-mock/mock-operation'

const authors = defineCollection({
  name: 'authors',
  label: 'Authors',
  titleField: 'name',
  publishable: true,
  fields: field.object({ name: field.string({ label: 'Name' }) }),
})

const topics = defineCollection({
  name: 'topics',
  label: 'Topics',
  titleField: 'name',
  fields: field.object({ name: field.string({ label: 'Name' }) }),
})

export const posts = defineCollection({
  name: 'posts',
  label: 'Posts',
  titleField: 'title',
  publishable: true,
  sortable: true,
  fields: field.object({
    title: field.string({ label: 'Title', index: true }),
    image: asset({ label: 'Image', accept: ['image'] }).optional(),
    author: reference(authors, { label: 'Author' }),
    topic: reference(topics, { label: 'Topic' }),
  }),
})

export const blogCollections = { posts, authors, topics }

export const blogWorkspace: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  collections: blogCollections,
}

type BlogCollection = keyof typeof blogCollections

const UPDATED_AT = '2026-12-18T10:00:00Z'

function itemRow(
  collection: BlogCollection,
  index: number,
  draftData: Record<string, unknown>,
  status: 'draft' | 'published' = 'published',
) {
  const prefix = Object.keys(blogCollections).indexOf(collection) + 1
  return {
    __typename: 'CollectionItem' as const,
    rowId: `4${prefix}000000-0000-7000-8000-${String(index).padStart(12, '0')}`,
    revision: 1,
    status,
    orderIndex: `a${index}`,
    createdAt: UPDATED_AT,
    updatedAt: UPDATED_AT,
    publishedAt: status === 'published' ? UPDATED_AT : null,
    deletedAt: null,
    pendingOperation: null,
    draftData,
    draftTitle: itemTitle(blogCollections[collection], { draftData }),
  }
}

const authorRows = [
  'Lena Brandt',
  'Tomasz Wolny',
  'Aiko Mori',
  'Jonas Reuter',
  'Priya Nair',
].map((name, index) => itemRow('authors', index, { name }))

const topicRows = ['Engineering', 'Design systems', 'Releases'].map(
  (name, index) => itemRow('topics', index, { name }),
)

const articles = [
  { title: 'Forms people finish', author: 0, topic: 1 },
  { title: 'Tables with a million rows', author: 1, topic: 0 },
  { title: 'Maps', author: 2, topic: 0 },
  { title: 'Charts for small screens', author: 3, topic: 1 },
  { title: 'Schemas as a single source', author: 4, topic: 0 },
  { title: 'Reusable layout blocks', author: 0, topic: 2 },
]

const DRAFT_INDEX = 2

const postRows = articles.map(({ title, author, topic }, index) =>
  itemRow(
    'posts',
    index,
    {
      title,
      image: assetMarker(BLOG_IMAGES[index]!.id, 'image'),
      author: itemReference('authors', authorRows[author]!.rowId),
      topic: itemReference('topics', topicRows[topic]!.rowId),
    },
    index === DRAFT_INDEX ? 'draft' : 'published',
  ),
)

export const draftPost = postRows[DRAFT_INDEX]!

/** The title the draft is published with. */
export const publishedTitle = 'Maps without a map library'

const rows = new Map([
  ['posts', postRows],
  ['authors', authorRows],
  ['topics', topicRows],
])

const references = {
  __typename: 'ContentRefConnection' as const,
  nodes: [...authorRows, ...topicRows].map(({ rowId, draftTitle }) => ({
    __typename: 'ItemReference' as const,
    rowId: `reference-${rowId}`,
    item: {
      __typename: 'CollectionItem' as const,
      rowId,
      draftTitle,
      deletedAt: null,
    },
  })),
}

const rowsOf = (collection: string) => rows.get(collection) ?? []

export const collectionOperations = [
  mockOperation(CollectionCountsQuery, () => ({
    collections: {
      __typename: 'CollectionConnection' as const,
      nodes: [...rows].map(([name, items]) => ({
        __typename: 'Collection' as const,
        rowId: `collection-${name}`,
        name,
        itemCount: items.length,
      })),
    },
  })),
  mockOperation(CollectionGridItemsQuery, ({ collection }) => ({
    collectionItemsList: rowsOf(collection).map((row) =>
      Object.assign({}, row, {
        treePath: [row.rowId],
        references,
      }),
    ),
  })),
  mockOperation(CollectionItemQuery, ({ rowId }) => ({
    collectionItem:
      [...rows.values()].flat().find((row) => row.rowId === rowId) ?? null,
  })),
  mockOperation(ItemReferenceOptionsQuery, ({ collection }) => ({
    collectionItemsList: rowsOf(collection),
  })),
  mockOperation(PublishChangedSubscription, () => ({ publishChanged: null })),
  mockOperation(PublishOperationChangedSubscription, () => ({
    publishOperationChanged: null,
  })),
  mockOperation(ContentCollectionChangedSubscription, () => ({
    collectionChanged: null,
  })),
]
