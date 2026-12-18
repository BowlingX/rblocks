import { generateNKeysBetween } from 'fractional-indexing'
import { HttpResponse } from 'msw/http'
import { delay } from 'msw/utils/delay'

import type {
  CollectionGridItemsQueryVariables,
  CollectionItemsRead,
  ContentRestoreCollectionItemMutationVariables,
  PublishOpKind,
} from '#gql/graphql.js'
import type { CollectionRegistry } from '#schema/collection.js'

import {
  mockCollectionItemCountQueryBlocks,
  mockCollectionGridItemsQueryBlocks,
  mockCollectionItemHistoryDataQueryBlocks,
  mockCollectionItemHistoryDiffQueryBlocks,
  mockCollectionItemHistoryQueryBlocks,
  mockCollectionTreeNodesQueryBlocks,
  mockCollectionCountsQueryBlocks,
  mockCollectionItemQueryBlocks,
  mockContentCollectionItemsBatchQueryBlocks,
  mockContentCollectionItemsQueryBlocks,
  mockContentCollectionItemsCountQueryBlocks,
  mockContentCreateCollectionItemMutationBlocks,
  mockContentDeleteCollectionItemMutationBlocks,
  mockContentMoveCollectionItemMutationBlocks,
  mockContentPublishCollectionItemMutationBlocks,
  mockContentUnpublishCollectionItemMutationBlocks,
  mockContentRestoreCollectionItemMutationBlocks,
  mockContentUpdateCollectionItemMutationBlocks,
  mockDeletedCollectionItemsQueryBlocks,
  mockEmptyCollectionTrashMutationBlocks,
  mockItemReferenceOptionsQueryBlocks,
  mockItemUsagesQueryBlocks,
  mockPurgeCollectionItemMutationBlocks,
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
      status: field.string({ label: 'Review status' }).optional(),
    }),
  }),
  categories,
  topics: defineCollection({
    name: 'topics',
    label: 'Topics',
    titleField: 'name',
    publishable: true,
    sortable: true,
    parentField: 'parent',
    fields: field.object({
      name: field.string({ label: 'Name' }),
      parent: reference('topics', { label: 'Parent', index: true }),
    }),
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
  pendingOperation?: PublishOpKind | null
}

const STATUSES: Status[] = ['published', 'changed', 'draft']

export function storyItem(
  collection: string,
  index: number,
  draftData: Record<string, unknown>,
  orderIndex: string | null = null,
  rowId = `${collection}-${String(index).padStart(3, '0')}`,
): StoryItem {
  const at = new Date(Date.UTC(2026, 8, 1, 10, index)).toISOString()
  return {
    __typename: 'CollectionItem',
    rowId,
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
        status: index % 2 === 0 ? 'In review' : 'Approved',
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

export const TOPIC_KEYS = generateNKeysBetween(null, null, 6)

const topicRowId = (index: number) => `topics-${String(index).padStart(3, '0')}`

/** The topic tree A > A1, A2 > A2x, A3; B, with `idOf` naming each item's row id. */
export function seedTopics(idOf = topicRowId) {
  const topic = (index: number, name: string, parent: number | null) =>
    storyItem(
      'topics',
      index,
      {
        name: `Topic ${name}`,
        parent: parent === null ? null : itemReference('topics', idOf(parent)),
      },
      TOPIC_KEYS[index],
      idOf(index),
    )
  return [
    topic(0, 'A', null),
    topic(1, 'A1', 0),
    topic(2, 'A2', 0),
    topic(3, 'A2x', 2),
    topic(4, 'A3', 0),
    topic(5, 'B', null),
  ]
}

export function seedTopicTree(roots: number, children: number) {
  const rootKeys = generateNKeysBetween(null, null, roots)
  const childKeys = generateNKeysBetween(null, null, children)
  const size = children + 1
  return Array.from({ length: roots * size }, (_, index) => {
    const root = Math.floor(index / size)
    const child = (index % size) - 1
    const parent = storyItem('topics', root * size, {}).rowId
    return child < 0
      ? storyItem(
          'topics',
          index,
          { name: `Topic R${root}`, parent: null },
          rootKeys[root],
        )
      : storyItem(
          'topics',
          index,
          {
            name: `Topic R${root}.${child}`,
            parent: itemReference('topics', parent),
          },
          childKeys[child],
        )
  })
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

const outside = (treePath: (item: StoryItem) => string[], filter: unknown) => {
  const anchor = (filter as { $notWithin?: string } | null)?.$notWithin
  return (item: StoryItem) => !anchor || !treePath(item).includes(anchor)
}

const row = ({
  collection: _collection,
  deletedAt: _deletedAt,
  pendingOperation: _pendingOperation,
  ...item
}: StoryItem) => item

type RestoreVariables = Pick<
  ContentRestoreCollectionItemMutationVariables,
  'data' | 'parentId' | 'toRoot'
>

const restoredData = (item: StoryItem, variables: RestoreVariables) => ({
  ...((variables.data ?? item.draftData) as object),
  ...newParent(item.collection, variables),
})

function newParent(collection: string, { parentId, toRoot }: RestoreVariables) {
  if (toRoot) return { parent: null }
  return parentId ? { parent: itemReference(collection, parentId) } : {}
}

type ListVariables = Pick<
  CollectionGridItemsQueryVariables,
  'collection' | 'search' | 'sort' | 'desc' | 'after' | 'first'
>

interface CollectionStoryOptions {
  /** Holds every page after the first, e.g. to drop past the loaded rows. */
  holdNextPages?: boolean
  /** The collections the items belong to; defaults to `storyCollections`. */
  collections?: CollectionRegistry
  onWrite?: (operation: string, variables: unknown) => void
}

const matches = (term: string | null | undefined) => (item: StoryItem) =>
  !term ||
  Object.values(item.draftData).some((value) =>
    String(value).toLowerCase().includes(term.toLowerCase()),
  )

const draftRow = (item: StoryItem, treePath: TreePath) => ({
  ...row(item),
  orderKey: item.orderIndex,
  treePath: treePath(item),
  slugPath: null,
})

function written<Payload extends string>(
  item: StoryItem,
  treePath: TreePath,
  payload: Payload,
) {
  item.revision += 1
  item.updatedAt = new Date().toISOString()
  if (item.status === 'published') item.status = 'changed'
  return { item: { __typename: payload, result: draftRow(item, treePath) } }
}

const UNIQUE_FIELDS: Record<string, readonly string[]> = { posts: ['slug'] }

const STORY_DELETER = {
  __typename: 'UserProfile' as const,
  name: 'Ada Lovelace',
  image: null,
  kind: 'user' as const,
}

const gqlError = (code: string, message: string, detail?: unknown) => ({
  errors: [{ message, extensions: { code, detail } }],
})

const valueTaken = (conflicts: readonly object[]) =>
  gqlError(
    'COLLECTION_VALUE_TAKEN',
    'Another item already uses this value for a unique field.',
    conflicts,
  )

const PARENT_INVALID = gqlError(
  'COLLECTION_PARENT_INVALID',
  'An item’s parent must be another item of its collection.',
  { field: 'parent', reason: 'missing' },
)

const PARENT_MISSING = gqlError(
  'RESTORE_PARENT_MISSING',
  'The original location no longer exists. Choose where to restore this item.',
)

const STALE_REVISION = gqlError(
  'COLLECTION_ITEM_CONFLICT',
  'This item changed since you opened it.',
)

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

type Find = (rowId: string) => StoryItem | undefined
type TreePath = (item: StoryItem) => string[]

const referenceId = (value: unknown) =>
  isItemReference(value) ? value.id : value

function objectConditionMatches(
  actual: unknown,
  condition: object,
  within: (id: unknown, anchor: unknown) => boolean,
) {
  if ('in' in condition) return (condition.in as unknown[]).includes(actual)
  return 'within' in condition && within(actual, condition.within)
}

function conditionMatches(
  value: unknown,
  condition: unknown,
  within: (id: unknown, anchor: unknown) => boolean,
) {
  const actual = referenceId(value) ?? null
  if (condition === null || typeof condition !== 'object') {
    return actual === condition
  }
  return objectConditionMatches(actual, condition, within)
}

/** Matches a `CollectionWhere` on field values: equality, `in`, `null` and tree `within`. */
function whereMatches(find: Find, treePath: TreePath, where: unknown) {
  const within = (id: unknown, anchors: unknown) => {
    const target = typeof id === 'string' ? find(id) : undefined
    return (
      target !== undefined &&
      [anchors]
        .flat()
        .some((anchor) => treePath(target).includes(String(anchor)))
    )
  }
  const conditions = Object.entries((where ?? {}) as Record<string, unknown>)
  return (item: StoryItem) =>
    conditions.every(
      ([key, condition]) =>
        key.startsWith('$') ||
        conditionMatches(item.draftData[key], condition, within),
    )
}

function createStoryStore(items: StoryItem[], registry: CollectionRegistry) {
  const titleOf = (item: StoryItem) =>
    String(item.draftData[registry[item.collection]!.titleField] ?? '')
  const find = (rowId: string) => items.find((item) => item.rowId === rowId)
  const listed = (collection: string, term: string | null | undefined) =>
    items
      .filter(
        (item) => item.deletedAt === null && item.collection === collection,
      )
      .filter(matches(term))
  const references = (data: Record<string, unknown>) => ({
    __typename: 'ContentRefConnection' as const,
    nodes: Object.values(data)
      .filter((value) => isItemReference(value))
      .flatMap((ref) => {
        const target = find(ref.id)
        return target
          ? [
              {
                __typename: 'ItemReference' as const,
                rowId: `ref-${target.rowId}`,
                item: {
                  __typename: 'CollectionItem' as const,
                  rowId: target.rowId,
                  draftTitle: titleOf(target),
                  deletedAt: target.deletedAt,
                },
              },
            ]
          : []
      }),
  })
  const parentOf = ({ draftData: { parent } }: StoryItem) =>
    isItemReference(parent) ? find(parent.id) : undefined
  const treePath = (item: StoryItem): string[] => {
    const parent = parentOf(item)
    return [...(parent ? treePath(parent) : []), item.rowId]
  }
  const treeKey = (item: StoryItem) =>
    treePath(item)
      .map((id) => `${find(id)?.orderIndex ?? ''}.${id}`)
      .join('/')
  const subtree = (item: StoryItem, deletedAt: string | null): StoryItem[] => [
    item,
    ...items
      .filter(
        (child) => parentOf(child) === item && child.deletedAt === deletedAt,
      )
      .flatMap((child) => subtree(child, deletedAt)),
  ]
  const collectionCount = (name: string) => ({
    __typename: 'Collection' as const,
    rowId: `collection-${name}`,
    name,
    itemCount: listed(name, null).length,
  })
  const sortedPage = (variables: ListVariables, rows: StoryItem[]) =>
    pageAfter(
      rows.toSorted(
        variables.sort === '$tree'
          ? (a, b) => compareText(treeKey(a), treeKey(b))
          : compareBy(variables.sort ?? '$id', Boolean(variables.desc)),
      ),
      variables.after,
      variables.first,
    )
  const page = (variables: ListVariables) =>
    sortedPage(variables, listed(variables.collection, variables.search))
  const read = (query: CollectionItemsRead) =>
    sortedPage(
      query,
      listed(query.collection, query.search)
        .filter(byIds(query.filter))
        .filter(outside(treePath, query.filter))
        .filter(whereMatches(find, treePath, query.filter)),
    )
  const takenValues = (item: StoryItem, data: Record<string, unknown>) =>
    (UNIQUE_FIELDS[item.collection] ?? []).flatMap((field) => {
      const holder = listed(item.collection, null).find(
        (other) =>
          other.rowId !== item.rowId && other.draftData[field] === data[field],
      )
      return holder
        ? [
            {
              itemId: item.rowId,
              field,
              value: String(data[field]),
              ref: false,
              holderId: holder.rowId,
              holderTitle: titleOf(holder),
            },
          ]
        : []
    })
  const parentGone = ({ parent }: Record<string, unknown>) => {
    if (!isItemReference(parent)) return false
    const target = find(parent.id)
    return !target || target.deletedAt !== null
  }
  const setData = (item: StoryItem, data: unknown) => {
    const next = data as Record<string, unknown>
    if (parentGone(next)) return PARENT_INVALID
    const conflicts = takenValues(item, next)
    if (conflicts.length > 0) return valueTaken(conflicts)
    item.draftData = next
    return null
  }
  const deleted = (collection: string) =>
    items
      .filter((item) => item.collection === collection && item.deletedAt)
      .toSorted((a, b) => compareText(b.deletedAt ?? '', a.deletedAt ?? ''))
  const homeless = (item: StoryItem, { parentId, toRoot }: RestoreVariables) =>
    !toRoot && !parentId && Boolean(parentOf(item)?.deletedAt)
  const restore = (item: StoryItem, variables: RestoreVariables) => {
    if (homeless(item, variables)) return PARENT_MISSING
    const rejected = setData(item, restoredData(item, variables))
    if (rejected) return rejected
    for (const member of subtree(item, item.deletedAt)) member.deletedAt = null
    return null
  }
  return {
    items,
    find,
    listed,
    deleted,
    setData,
    restore,
    treePath,
    subtree,
    references,
    collectionCount,
    page,
    read,
    titleOf,
    registry,
  }
}

type StoryStore = ReturnType<typeof createStoryStore>

function readHandlers(store: StoryStore, holdNextPages: boolean) {
  return [
    mockContentCollectionItemsQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItemsList: store
            .page(variables)
            .map((item) => draftRow(item, store.treePath)),
        },
      }),
    ),
    mockContentCollectionItemsBatchQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItemsBatch: [variables.queries].flat().map((query) => ({
            __typename: 'CollectionItemsBatchEntry' as const,
            items: store
              .read(query)
              .map((item) => draftRow(item, store.treePath)),
          })),
        },
      }),
    ),
    mockCollectionGridItemsQueryBlocks(async ({ variables }) => {
      if (holdNextPages && variables.after) await delay('infinite')
      return HttpResponse.json({
        data: {
          collectionItemsList: store.page(variables).map((item) =>
            Object.assign(row(item), {
              treePath: store.treePath(item),
              references: store.references(item.draftData),
              pendingOperation: item.pendingOperation ?? null,
            }),
          ),
        },
      })
    }),
    mockCollectionTreeNodesQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItemsList: store
            .page({ ...variables, sort: '$tree', first: 500 })
            .map((item) => ({
              __typename: 'CollectionItem' as const,
              rowId: item.rowId,
              draftTitle: store.titleOf(item),
              status: item.status,
              treePath: store.treePath(item),
            })),
        },
      }),
    ),
    mockItemReferenceOptionsQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItemsList: store
            .listed(variables.collection, variables.search)
            .filter(byIds(variables.filter))
            .filter(outside(store.treePath, variables.filter))
            .slice(0, variables.first ?? 50)
            .map((item) => ({
              __typename: 'CollectionItem' as const,
              rowId: item.rowId,
              status: item.status,
              draftTitle: store.titleOf(item),
              ancestorsList: variables.tree
                ? store
                    .treePath(item)
                    .slice(0, -1)
                    .map((id) => ({
                      __typename: 'CollectionItem' as const,
                      rowId: id,
                      draftTitle: store.titleOf(store.find(id)!),
                    }))
                : undefined,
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
            __typename: 'CollectionConnection' as const,
            nodes: Object.keys(store.registry).map((name) =>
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
    mockDeletedCollectionItemsQueryBlocks(({ variables }) => {
      const items = store.deleted(variables.collection)
      return HttpResponse.json({
        data: {
          deletedCollectionItems: {
            __typename: 'CollectionItemConnection' as const,
            nodes: items.map((item) => ({
              ...row(item),
              deletedAt: item.deletedAt,
              deletedByUser: STORY_DELETER,
            })),
            pageInfo: {
              __typename: 'PageInfo' as const,
              hasNextPage: false,
              endCursor: null,
            },
            totalCount: items.length,
          },
        },
      })
    }),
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
        store.registry[variables.collection]?.sortable
          ? nextOrderIndex(keys)
          : null,
      )
      item.status = 'draft'
      store.items.push(item)
      return HttpResponse.json({
        data: {
          item: {
            __typename: 'CreateCollectionItemPayload' as const,
            result: draftRow(item, store.treePath),
          },
        },
      })
    }),
    mockContentUpdateCollectionItemMutationBlocks(({ variables }) => {
      const item = change('update', variables)
      const rejected =
        item.revision === variables.revision
          ? store.setData(item, variables.data)
          : STALE_REVISION
      return rejected
        ? HttpResponse.json(rejected)
        : HttpResponse.json({
            data: written(item, store.treePath, 'UpdateCollectionItemPayload'),
          })
    }),
    mockContentRestoreCollectionItemMutationBlocks(({ variables }) => {
      const item = change('restore', variables)
      const rejected = store.restore(item, variables)
      return HttpResponse.json(
        rejected ?? {
          data: written(item, store.treePath, 'RestoreCollectionItemPayload'),
        },
      )
    }),
    mockPurgeCollectionItemMutationBlocks(({ variables }) => {
      const item = change('purge', variables)
      store.items.splice(store.items.indexOf(item), 1)
      return HttpResponse.json({
        data: {
          purgeCollectionItem: {
            __typename: 'PurgeCollectionItemPayload' as const,
            result: {
              __typename: 'CollectionItem' as const,
              rowId: item.rowId,
            },
          },
        },
      })
    }),
    mockEmptyCollectionTrashMutationBlocks(({ variables }) => {
      onWrite?.('emptyTrash', variables)
      const purged = store
        .deleted(variables.collection)
        .filter((item) => item.publishedAt === null)
      for (const item of purged) {
        store.items.splice(store.items.indexOf(item), 1)
      }
      return HttpResponse.json({
        data: {
          emptyCollectionTrash: {
            __typename: 'EmptyCollectionTrashPayload' as const,
            result: purged.length,
          },
        },
      })
    }),
    mockContentDeleteCollectionItemMutationBlocks(({ variables }) => {
      const item = change('delete', variables)
      const deletedAt = new Date().toISOString()
      for (const member of store.subtree(item, null)) {
        member.deletedAt = deletedAt
      }
      return HttpResponse.json({
        data: written(item, store.treePath, 'DeleteCollectionItemPayload'),
      })
    }),
    mockContentMoveCollectionItemMutationBlocks(({ variables }) => {
      const item = change('move', variables)
      item.orderIndex = variables.orderIndex
      return HttpResponse.json({
        data: written(item, store.treePath, 'MoveCollectionItemPayload'),
      })
    }),
    mockContentPublishCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('publish', variables)
      return HttpResponse.json({
        data: {
          queueCollectionItemPublish: {
            __typename: 'QueueCollectionItemPublishPayload' as const,
            result: {
              __typename: 'PublishOperationPublishContent' as const,
              rowId: variables.id,
            },
          },
        },
      })
    }),
    mockContentUnpublishCollectionItemMutationBlocks(({ variables }) => {
      onWrite?.('unpublish', variables)
      return HttpResponse.json({
        data: {
          queueCollectionItemUnpublish: {
            __typename: 'QueueCollectionItemUnpublishPayload' as const,
            result: {
              __typename: 'PublishOperationUnpublish' as const,
              rowId: variables.id,
            },
          },
        },
      })
    }),
  ]
}

/** An in-memory collection backend for stories over the msw-mocked GraphQL endpoint. */
export function collectionStoryHandlers(
  items: StoryItem[],
  {
    holdNextPages = false,
    onWrite,
    collections = storyCollections,
  }: CollectionStoryOptions = {},
) {
  const store = createStoryStore(items, collections)
  return [
    ...readHandlers(store, holdNextPages),
    ...writeHandlers(store, onWrite),
  ]
}

const POST_VERSIONS: readonly Record<string, unknown>[] = [
  {
    title: 'First title',
    slug: 'first-title',
    featured: false,
    category: null,
  },
  {
    title: 'Second title',
    slug: 'second-title',
    featured: true,
    category: null,
  },
]

/** Versions of Topic A2x; the first one sits below a purged topic. */
export const TOPIC_VERSIONS = [
  {
    name: 'Topic A2x first',
    parent: itemReference('topics', '0199a000-0000-7000-8000-000000000001'),
  },
  { name: 'Topic A2x', parent: itemReference('topics', 'topics-002') },
]

function versionOf(historyId: string) {
  const [itemId = '', version = ''] = historyId.split(':v')
  return [itemId, Number(version) - 1] as const
}

/** The published `versions` (oldest first) of every item, listed newest first. */
export function itemHistoryHandlers(versions = POST_VERSIONS) {
  const storyVersion = (itemId: string, index: number) => ({
    __typename: 'CollectionItemHistory' as const,
    rowId: `${itemId}:v${index + 1}`,
    action: 'publish' as const,
    createdAt: new Date(Date.UTC(2026, 8, 1 + index)).toISOString(),
    data: versions[index]!,
    publishedByUser: null,
    createdByUser: null,
  })
  return [
    mockCollectionItemHistoryQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItem: {
            __typename: 'CollectionItem',
            rowId: variables.itemId,
            histories: {
              __typename: 'CollectionItemHistoryConnection',
              nodes: versions
                .map((_, index) => storyVersion(variables.itemId, index))
                .toReversed(),
              pageInfo: {
                __typename: 'PageInfo',
                hasNextPage: false,
                endCursor: null,
              },
              totalCount: versions.length,
            },
          },
        },
      }),
    ),
    mockCollectionItemHistoryDiffQueryBlocks(({ variables }) => {
      const [itemId, index] = versionOf(variables.historyId)
      return HttpResponse.json({
        data: {
          collectionItemHistory: {
            ...storyVersion(itemId, index),
            previous: index > 0 ? storyVersion(itemId, index - 1) : null,
          },
        },
      })
    }),
    mockCollectionItemHistoryDataQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          collectionItemHistory: storyVersion(
            ...versionOf(variables.historyId),
          ),
        },
      }),
    ),
  ]
}
