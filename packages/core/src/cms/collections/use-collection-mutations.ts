'use client'

import { useMemo } from 'react'

import type { ApolloCache, ApolloClient } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'

import type { CollectionSchema } from '#schema/collection.js'
import type { RowReorder } from '#ui/data-grid'

import { orderIndexBetween } from '#cms/tree-order'
import {
  type RestorePlace,
  restoreVariables,
} from '#content/collections/client.js'
import {
  ContentCollectionItemDraftFragment,
  ContentCollectionItemFragment,
  ContentCollectionItemsQuery,
  ContentCollectionPageItemFragment,
  ContentCreateCollectionItemMutation,
  ContentDeleteCollectionItemMutation,
  ContentMoveCollectionItemMutation,
  ContentPublishCollectionItemMutation,
  ContentRestoreCollectionItemMutation,
  ContentUnpublishCollectionItemMutation,
  ContentUpdateCollectionItemMutation,
} from '#content/collections/operations.js'
import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'

import type { CollectionRow } from './collection-row.js'

import { PurgeCollectionItemMutation } from './operations.js'

type WriteResult = {
  item?: {
    result?: FragmentType<typeof ContentCollectionItemDraftFragment> | null
  } | null
}

type ItemRef = Pick<CollectionRow, 'rowId' | 'revision'>

const savedItem = (data: WriteResult | null | undefined) => {
  const row = data?.item?.result
  return row
    ? unmask(
        ContentCollectionItemFragment,
        unmask(ContentCollectionItemDraftFragment, row),
      )
    : null
}

async function followingOrderIndex(
  client: ApolloClient,
  collection: string,
  rowId: string,
) {
  const { data } = await client.query({
    query: ContentCollectionItemsQuery,
    variables: {
      collection,
      published: false,
      sort: '$order',
      desc: false,
      after: rowId,
      first: 1,
    },
    fetchPolicy: 'no-cache',
  })
  const following = data?.collectionItemsList?.[0]
  return following
    ? (unmask(
        ContentCollectionItemFragment,
        unmask(ContentCollectionPageItemFragment, following),
      ).orderIndex ?? null)
    : null
}

const itemCacheId = (cache: ApolloCache, rowId: string) =>
  cache.identify({ __typename: 'CollectionItem', rowId })

const evicting = (row: ItemRef) => ({
  variables: { id: row.rowId, revision: row.revision },
  update(cache: ApolloCache) {
    cache.evict({ id: itemCacheId(cache, row.rowId) })
  },
})

const restoring = (row: ItemRef, data: unknown, place?: RestorePlace) => ({
  variables: {
    id: row.rowId,
    revision: row.revision,
    data,
    ...restoreVariables(place),
  },
})

async function moveItem(
  client: ApolloClient,
  collection: string,
  { row, previous, next }: RowReorder<CollectionRow>,
  hasNextPage: boolean,
) {
  const upper =
    next === null && previous !== null && hasNextPage
      ? await followingOrderIndex(client, collection, previous.rowId)
      : (next?.orderIndex ?? null)
  const orderIndex = orderIndexBetween(previous?.orderIndex ?? null, upper)
  const id = itemCacheId(client.cache, row.rowId)
  client.cache.modify({ id, fields: { orderIndex: () => orderIndex } })
  try {
    await client.mutate({
      mutation: ContentMoveCollectionItemMutation,
      variables: { id: row.rowId, orderIndex },
    })
  } catch (error) {
    client.cache.modify({
      id,
      fields: { orderIndex: () => row.orderIndex },
    })
    throw error
  }
}

/** Writes to one collection's items, keeping the cached lists in step; `onListChanged` runs after a create, delete or restore. */
export function useCollectionMutations(
  collection: CollectionSchema,
  onListChanged: (collection: string) => void,
) {
  const client = useApolloClient()

  return useMemo(() => {
    const { name, fields } = collection
    const listChanged = <T>(result: T) => {
      onListChanged(name)
      return result
    }
    return {
      async create(data: unknown) {
        const result = await client.mutate({
          mutation: ContentCreateCollectionItemMutation,
          variables: {
            collection: name,
            data: fields.parse(data),
            orderIndex: null,
          },
        })
        return listChanged(savedItem(result.data))
      },
      async update(rowId: string, data: unknown, revision: number) {
        const result = await client.mutate({
          mutation: ContentUpdateCollectionItemMutation,
          variables: { id: rowId, data: fields.parse(data), revision },
        })
        return listChanged(savedItem(result.data))
      },
      remove: (row: ItemRef) =>
        client
          .mutate({
            mutation: ContentDeleteCollectionItemMutation,
            ...evicting(row),
          })
          .then(listChanged),
      /** Restores a deleted item with the items deleted with it. */
      restore: (row: ItemRef, data?: unknown, place?: RestorePlace) =>
        client
          .mutate({
            mutation: ContentRestoreCollectionItemMutation,
            ...restoring(
              row,
              data === undefined ? null : fields.parse(data),
              place,
            ),
          })
          .then(listChanged),
      /** Permanently deletes a deleted item that is not live. */
      purge: (row: ItemRef) =>
        client
          .mutate({ mutation: PurgeCollectionItemMutation, ...evicting(row) })
          .then(listChanged),
      publish: (row: Pick<CollectionRow, 'rowId'>) =>
        client.mutate({
          mutation: ContentPublishCollectionItemMutation,
          variables: { id: row.rowId },
        }),
      unpublish: (row: Pick<CollectionRow, 'rowId'>) =>
        client.mutate({
          mutation: ContentUnpublishCollectionItemMutation,
          variables: { id: row.rowId },
        }),
      move: (reorder: RowReorder<CollectionRow>, hasNextPage: boolean) =>
        moveItem(client, name, reorder, hasNextPage),
    }
  }, [client, collection, onListChanged])
}

export type CollectionMutations = ReturnType<typeof useCollectionMutations>
