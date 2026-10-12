import { generateNKeysBetween } from 'fractional-indexing'
import { HttpResponse, delay } from 'msw'

import type { CollectionGridItemsQueryVariables } from '#gql/graphql.js'
import type { CollectionRegistry } from '#schema/collection.js'

import {
  mockCollectionItemCountQueryBlocks,
  mockCollectionGridItemsQueryBlocks,
  mockCollectionCountsQueryBlocks,
  mockCollectionItemQueryBlocks,
  mockContentCollectionItemsQueryBlocks,
  mockContentCollectionItemsCountQueryBlocks,
  mockContentCreateCollectionItemMutationBlocks,
  mockContentDeleteCollectionItemMutationBlocks,
  mockContentMoveCollectionItemMutationBlocks,
  mockContentUnpublishCollectionItemMutationBlocks,
  mockContentUpdateCollectionItemMutationBlocks,
  mockItemReferenceOptionsQueryBlocks,
  mockItemUsagesQueryBlocks,
} from '#cms/static/__mocks__/msw.js'
import { nextOrderIndex } from '#cms/tree-order'
import { asset } from '#fields/asset/asset.js'
import { isItemReference, itemReference } from '#fields/reference/helpers.js'
import { reference } from '#fields/reference/reference.js'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

const categories = defineCollection({
  name: 'categories',
  label: 'Categories',
  titleField: 'name',
  publishable: true,
  sortable: true,
  fields: field.object({ name: field.string({ label: 'Name' }) }),
})

export const storyCollections = {
  posts: defineCollection({
    name: 'posts',
    label: 'Blog posts',
    titleField: 'title',
    publishable: true,
    fields: field.object({
      title: field.string({ label: 'Title', index: true }),
      slug: field.string({ label: 'Slug', index: 'unique' }),
      featured: field.boolean({ label: 'Featured', index: true }),
      category: reference(categories, { label: 'Category' }),
      cover: asset({ label: 'Cover' }).optional(),
    }),
  }),
  categories,
} satisfies CollectionRegistry

type Status = 'draft' | 'published' | 'changed'

interface StoryItem {
  __typename: 'CollectionItem'
  rowId: string
  collection: string
  revision: number
  status: Status
  orderIndex: string | null
  createdAt: string
  updatedAt: string
  publishedAt: string | null
  deletedAt: string | null
  draftData: Record<string, unknown>
}

const STATUSES: Status[] = ['published', 'changed', 'draft']

function storyItem(
  collection: string,
  index: number,
  draftData: Record<string, unknown>,
  orderIndex: string | null = null,
): StoryItem {
  const at = new Date(Date.UTC(2026, 8, 1, 10, index)).toISOString()
  return {
    __typename: 'CollectionItem',
    rowId: `${collection}-${String(index).padStart(3, '0')}`,
    collection,
    revision: 1,
    status: STATUSES[index % STATUSES.length]!,
    orderIndex,
    createdAt: at,
    updatedAt: at,
    publishedAt: null,
    deletedAt: null,
    draftData,
  }
}

const postCategory = (index: number) => {
  if (index === 57) return itemReference('categories', 'categories-999')
  return index % 4 === 3
    ? itemReference(
        'categories',
        `categories-${String(index % 3).padStart(3, '0')}`,
      )
    : null
}

export function seedItems(posts: number, categories: number) {
  const keys = generateNKeysBetween(null, null, categories)
  return [
    ...Array.from({ length: posts }, (_, index) =>
      storyItem('posts', index, {
        title: `Post ${String(index).padStart(3, '0')}`,
        slug: `post-${index}`,
        featured: index % 4 === 0,
        category: postCategory(index),
        ...(index % 3 === 0 && {
          cover: { $asset: true, id: `asset-${index}`, kind: 'image' },
        }),
      }),
    ),
    ...keys.map((key, index) =>
      storyItem(
        'categories',
        index,
        { name: `Category ${String(index).padStart(3, '0')}` },
        key,
      ),
    ),
  ]
}

const SYSTEM_SORTS: Record<string, (item: StoryItem) => string | null> = {
  $order: (item) => item.orderIndex,
  $createdAt: (item) => item.createdAt,
  $updatedAt: (item) => item.updatedAt,
}

const compareText = (left: string, right: string) =>
  left < right ? -1 : Number(left > right)

function compareBy(sort: string, desc: boolean) {
  const value =
    SYSTEM_SORTS[sort] ??
    ((item: StoryItem) => item.draftData[sort] as string | null)
  const direction = desc ? -1 : 1
  return (a: StoryItem, b: StoryItem) =>
    direction *
    (compareText(value(a) ?? '', value(b) ?? '') ||
      a.rowId.localeCompare(b.rowId))
}

function pageAfter(
  sorted: readonly StoryItem[],
  after: string | null | undefined,
  first: number | null | undefined,
) {
  const start = after ? sorted.findIndex((item) => item.rowId === after) + 1 : 0
  return sorted.slice(start, start + (first ?? 50))
}

const byIds = (filter: unknown) => {
  const ids = (filter as { $id?: { in?: string[] } } | null)?.$id?.in
  return (item: StoryItem) => !ids || ids.includes(item.rowId)
}

const row = ({
  collection: _collection,
  deletedAt: _deletedAt,
  ...item
}: StoryItem) => item

type ListVariables = Pick<
  CollectionGridItemsQueryVariables,
  'collection' | 'search' | 'sort' | 'desc' | 'after' | 'first'
>

interface CollectionStoryOptions {
  /** Holds every page after the first, e.g. to drop past the loaded rows. */
  holdNextPages?: boolean
  onWrite?: (operation: string, variables: unknown) => void
}

const registry = storyCollections as CollectionRegistry

const titleOf = (item: StoryItem) =>
  String(item.draftData[registry[item.collection]!.titleField] ?? '')

const matches = (term: string | null | undefined) => (item: StoryItem) =>
  !term ||
  Object.values(item.draftData).some((value) =>
    String(value).toLowerCase().includes(term.toLowerCase()),
  )

function written(item: StoryItem) {
  item.revision += 1
  item.updatedAt = new Date().toISOString()
  if (item.status === 'published') item.status = 'changed'
  return { item: { result: row(item) } }
}

const EMPTY_USAGES = {
  __typename: 'ContentRefConnection' as const,
  nodes: [],
  pageInfo: {
    __typename: 'PageInfo' as const,
    hasNextPage: false,
    endCursor: null,
  },
  totalCount: 0,
}

function createStoryStore(items: StoryItem[]) {
  const find = (rowId: string) => items.find((item) => item.rowId === rowId)
  const listed = (collection: string, term: string | null | undefined) =>
    items
      .filter(
        (item) => item.deletedAt === null && item.collection === collection,
      )
      .filter(matches(term))
  const referencedTitles = (data: Record<string, unknown>) => {
    const titles = Object.values(data)
      .filter((value) => isItemReference(value))
      .flatMap((ref) => {
        const target = find(ref.id)
        return target?.deletedAt === null
          ? [[ref.id, titleOf(target)] as const]
          : []
      })
    return titles.length > 0 ? Object.fromEntries(titles) : null
  }
  const collectionCount = (name: string) => ({
    __typename: 'Collection' as const,
    rowId: `collection-${name}`,
    name,
    itemCount: listed(name, null).length,
  })
  const page = (variables: ListVariables) =>
    pageAfter(
      listed(variables.collection, variables.search).toSorted(
        compareBy(variables.sort ?? '$id', Boolean(variables.desc)),
      ),
      variables.after,
      variables.first,
    )
  return { items, find, listed, referencedTitles, collectionCount, page }
}

type StoryStore = ReturnType<typeof createStoryStore>

function readHandlers(store: StoryStore, holdNextPages: boolean) {
  return [
    mockContentCollectionItemsQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: { collectionItemsList: store.page(variables).map(row) },
      }),
    ),
    mockCollectionGridItemsQueryBlocks(async ({ variables }) => {
      if (holdNextPages && variables.after) await delay('infinite')
      return HttpResponse.json({
        data: {
          collectionItemsList: store.page(variables).map((item) =>
            Object.assign(row(item), {
              referencedItemTitles: store.referencedTitles(item.draftData),
            }),
          ),
        },
      })
    }),
    mockItemReferenceOptionsQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItemsList: store
            .listed(variables.collection, variables.search)
            .filter(byIds(variables.filter))
            .slice(0, variables.first ?? 50)
            .map((item) => ({
              __typename: 'CollectionItem' as const,
              rowId: item.rowId,
              status: item.status,
              draftTitle: titleOf(item),
            })),
        },
      }),
    ),
    mockItemUsagesQueryBlocks(() =>
      HttpResponse.json({ data: { collectionItemUsages: EMPTY_USAGES } }),
    ),
    mockCollectionCountsQueryBlocks(() =>
      HttpResponse.json({
        data: {
          collections: {
            nodes: Object.keys(storyCollections).map((name) =>
              store.collectionCount(name),
            ),
          },
        },
      }),
    ),
    mockCollectionItemCountQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: { collectionByName: store.collectionCount(variables.name) },
      }),
    ),
    mockContentCollectionItemsCountQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItemsCount: store.listed(
            variables.collection,
            variables.search,
          ).length,
        },
      }),
    ),
    mockCollectionItemQueryBlocks(({ variables }) => {
      const item = store.find(variables.rowId)
      return HttpResponse.json({
        data: {
          collectionItem: item
            ? { ...row(item), deletedAt: item.deletedAt }
            : null,
        },
      })
    }),
  ]
}

function writeHandlers(
  store: StoryStore,
  onWrite: CollectionStoryOptions['onWrite'],
) {
  const change = (operation: string, variables: { id: string }) => {
    onWrite?.(operation, variables)
    return store.find(variables.id)!
  }
  return [
    mockContentCreateCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('create', variables)
      const keys = store
        .listed(variables.collection, null)
        .flatMap((item) => (item.orderIndex ? [item.orderIndex] : []))
      const item = storyItem(
        variables.collection,
        store.items.length,
        variables.data as Record<string, unknown>,
        registry[variables.collection]?.sortable ? nextOrderIndex(keys) : null,
      )
      item.status = 'draft'
      store.items.push(item)
      return HttpResponse.json({ data: { item: { result: row(item) } } })
    }),
    mockContentUpdateCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('update', variables)
      const item = store.find(variables.id)
      if (!item || item.revision !== variables.revision) {
        return HttpResponse.json({
          errors: [
            {
              message: 'This item changed since you opened it.',
              extensions: { code: 'COLLECTION_ITEM_CONFLICT' },
            },
          ],
        })
      }
      item.draftData = variables.data as Record<string, unknown>
      return HttpResponse.json({ data: written(item) })
    }),
    mockContentDeleteCollectionItemMutationBlocks(({ variables }) => {
      const item = change('delete', variables)
      item.deletedAt = new Date().toISOString()
      return HttpResponse.json({ data: written(item) })
    }),
    mockContentMoveCollectionItemMutationBlocks(({ variables }) => {
      const item = change('move', variables)
      item.orderIndex = variables.orderIndex
      return HttpResponse.json({ data: written(item) })
    }),
    mockContentUnpublishCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('unpublish', variables)
      return HttpResponse.json({
        data: {
          queueCollectionItemUnpublish: { result: { rowId: variables.id } },
        },
      })
    }),
  ]
}

/** An in-memory collection backend for stories: listing, counts and writes over the msw-mocked GraphQL endpoint. */
export function collectionStoryHandlers(
  items: StoryItem[],
  { holdNextPages = false, onWrite }: CollectionStoryOptions = {},
) {
  const store = createStoryStore(items)
  return [
    ...readHandlers(store, holdNextPages),
    ...writeHandlers(store, onWrite),
  ]
}
