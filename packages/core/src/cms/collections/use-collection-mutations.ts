'use client'

import { useMemo } from 'react'

import type { ApolloCache, ApolloClient } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'

import type { CollectionSchema } from '#schema/collection.js'
import type { RowReorder } from '#ui/data-grid'

import {
  type RestorePlace,
  restoreVariables,
} from '#content/collections/client.js'
import {
  ContentCollectionItemDraftFragment,
  ContentCollectionItemFragment,
  ContentCreateCollectionItemMutation,
  ContentDeleteCollectionItemMutation,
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

import { itemCacheId, moveCollectionItem } from './move-collection-item.js'
import {
  EmptyCollectionTrashMutation,
  PurgeCollectionItemMutation,
} from './operations.js'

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

type ListChanged = <T>(result: T) => T

const trashMutations = (
  client: ApolloClient,
  { name, fields }: CollectionSchema,
  listChanged: ListChanged,
) => ({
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
  /** Permanently deletes every deleted item that is not live and resolves to their number. */
  async emptyTrash() {
    const result = await client.mutate({
      mutation: EmptyCollectionTrashMutation,
      variables: { collection: name },
    })
    return listChanged(result.data?.emptyCollectionTrash?.result ?? 0)
  },
})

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
      ...trashMutations(client, collection, listChanged),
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
        moveCollectionItem(client, name, reorder, hasNextPage),
    }
  }, [client, collection, onListChanged])
}

export type CollectionMutations = ReturnType<typeof useCollectionMutations>
