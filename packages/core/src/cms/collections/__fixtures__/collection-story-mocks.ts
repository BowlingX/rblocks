import { generateNKeysBetween } from 'fractional-indexing'
import { HttpResponse, delay } from 'msw'

import type { CollectionRegistry } from '#schema/collection.js'

import {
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
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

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
      cover: asset({ label: 'Cover' }).optional(),
    }),
  }),
  categories: defineCollection({
    name: 'categories',
    label: 'Categories',
    titleField: 'name',
    publishable: true,
    sortable: true,
    fields: field.object({ name: field.string({ label: 'Name' }) }),
  }),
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

export function seedItems(posts: number, categories: number) {
  const keys = generateNKeysBetween(null, null, categories)
  return [
    ...Array.from({ length: posts }, (_, index) =>
      storyItem('posts', index, {
        title: `Post ${String(index).padStart(3, '0')}`,
        slug: `post-${index}`,
        featured: index % 4 === 0,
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

interface CollectionStoryOptions {
  /** Holds every page after the first, e.g. to drop past the loaded rows. */
  holdNextPages?: boolean
  onWrite?: (operation: string, variables: unknown) => void
}

/** An in-memory collection backend for stories: listing, counts and writes over the msw-mocked GraphQL endpoint. */
export function collectionStoryHandlers(
  items: StoryItem[],
  { holdNextPages = false, onWrite }: CollectionStoryOptions = {},
) {
  const live = () => items.filter((item) => item.deletedAt === null)
  const find = (rowId: string) => items.find((item) => item.rowId === rowId)
  const written = (item: StoryItem) => {
    item.revision += 1
    item.updatedAt = new Date().toISOString()
    if (item.status === 'published') item.status = 'changed'
    return { item: { result: row(item) } }
  }
  const matches = (term: string | null | undefined) => (item: StoryItem) =>
    !term ||
    Object.values(item.draftData).some((value) =>
      String(value).toLowerCase().includes(term.toLowerCase()),
    )
  const holds = ({
    after,
    first,
  }: {
    after?: string | null
    first?: number | null
  }) => holdNextPages && Boolean(after) && first !== 1
  const listed = (collection: string, term: string | null | undefined) =>
    live()
      .filter((item) => item.collection === collection)
      .filter(matches(term))

  return [
    mockContentCollectionItemsQueryBlocks(async ({ variables }) => {
      if (holds(variables)) await delay('infinite')
      const sorted = listed(variables.collection, variables.search).toSorted(
        compareBy(variables.sort ?? '$id', Boolean(variables.desc)),
      )
      const page = pageAfter(sorted, variables.after, variables.first)
      return HttpResponse.json({
        data: { collectionItemsList: page.map(row) },
      })
    }),
    mockItemReferenceOptionsQueryBlocks(({ variables }) => {
      const { titleField } = (storyCollections as CollectionRegistry)[
        variables.collection
      ]!
      return HttpResponse.json({
        data: {
          collectionItemsList: listed(variables.collection, variables.search)
            .filter(byIds(variables.filter))
            .slice(0, variables.first ?? 50)
            .map((item) => ({
              __typename: 'CollectionItem' as const,
              rowId: item.rowId,
              status: item.status,
              draftTitle: String(item.draftData[titleField] ?? ''),
            })),
        },
      })
    }),
    mockItemUsagesQueryBlocks(() =>
      HttpResponse.json({
        data: {
          collectionItemUsages: {
            __typename: 'ContentRefConnection' as const,
            nodes: [],
            pageInfo: {
              __typename: 'PageInfo' as const,
              hasNextPage: false,
              endCursor: null,
            },
            totalCount: 0,
          },
        },
      }),
    ),
    mockCollectionCountsQueryBlocks(() =>
      HttpResponse.json({
        data: {
          collections: {
            nodes: Object.keys(storyCollections).map((name) => ({
              rowId: `collection-${name}`,
              name,
              itemCount: listed(name, null).length,
            })),
          },
        },
      }),
    ),
    mockContentCollectionItemsCountQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItemsCount: listed(variables.collection, variables.search)
            .length,
        },
      }),
    ),
    mockCollectionItemQueryBlocks(({ variables }) => {
      const item = find(variables.rowId)
      return HttpResponse.json({
        data: {
          collectionItem: item
            ? { ...row(item), deletedAt: item.deletedAt }
            : null,
        },
      })
    }),
    mockContentCreateCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('create', variables)
      const keys = listed(variables.collection, null).flatMap((item) =>
        item.orderIndex ? [item.orderIndex] : [],
      )
      const sortable = (storyCollections as CollectionRegistry)[
        variables.collection
      ]?.sortable
      const item = storyItem(
        variables.collection,
        items.length,
        variables.data as Record<string, unknown>,
        sortable ? nextOrderIndex(keys) : null,
      )
      item.status = 'draft'
      items.push(item)
      return HttpResponse.json({ data: { item: { result: row(item) } } })
    }),
    mockContentUpdateCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('update', variables)
      const item = find(variables.id)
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
      onWrite?.('delete', variables)
      const item = find(variables.id)!
      item.deletedAt = new Date().toISOString()
      return HttpResponse.json({ data: written(item) })
    }),
    mockContentMoveCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('move', variables)
      const item = find(variables.id)!
      item.orderIndex = variables.orderIndex
      return HttpResponse.json({ data: written(item) })
    }),
    mockContentUnpublishCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('unpublish', variables)
      return HttpResponse.json({
        data: {
          queueCollectionItemUnpublish: {
            result: { rowId: variables.id },
          },
        },
      })
    }),
  ]
}
