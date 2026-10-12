'use client'

import { useMemo } from 'react'

import type { ApolloCache, ApolloClient } from '@apollo/client'

import { useApolloClient, useMutation } from '@apollo/client/react'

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

const savedItem = (data: WriteResult | null | undefined) => {
  const row = data?.item?.result
  return row
    ? unmask(
        ContentCollectionItemFragment,
        unmask(ContentCollectionItemDraftFragment, row),
      )
    : null
}

/** The order key of the item after `rowId`, for drops past the loaded rows. */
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

/** A write that takes an item off every cached list once it succeeds. */
const evicting = (row: Pick<CollectionRow, 'rowId' | 'revision'>) => ({
  variables: { id: row.rowId, revision: row.revision },
  update(cache: ApolloCache) {
    cache.evict({ id: itemCacheId(cache, row.rowId) })
  },
})

/** Writes to one collection's items, keeping the cached lists in step; `onListChanged` refreshes lists and counts after a create, delete or restore. */
export function useCollectionMutations(
  collection: CollectionSchema,
  onListChanged: (collection: string) => void,
) {
  const client = useApolloClient()
  const [create] = useMutation(ContentCreateCollectionItemMutation)
  const [update] = useMutation(ContentUpdateCollectionItemMutation)
  const [remove] = useMutation(ContentDeleteCollectionItemMutation)
  const [restore] = useMutation(ContentRestoreCollectionItemMutation)
  const [unpublish] = useMutation(ContentUnpublishCollectionItemMutation)
  const [purge] = useMutation(PurgeCollectionItemMutation)
  const [moveItem] = useMutation(ContentMoveCollectionItemMutation)

  return useMemo(() => {
    const listChanged = <T>(result: T) => {
      onListChanged(collection.name)
      return result
    }
    return {
      async create(data: unknown) {
        const result = await create({
          variables: {
            collection: collection.name,
            data: collection.fields.parse(data),
            orderIndex: null,
          },
        })
        return listChanged(savedItem(result.data))
      },
      async update(rowId: string, data: unknown, revision: number) {
        const result = await update({
          variables: {
            id: rowId,
            data: collection.fields.parse(data),
            revision,
          },
        })
        return listChanged(savedItem(result.data))
      },
      remove: (row: Pick<CollectionRow, 'rowId' | 'revision'>) =>
        remove(evicting(row)).then(listChanged),
      /** Restores a deleted item with the items deleted with it, with `data` as its draft and `place` as its new location when given. */
      restore: (
        row: Pick<CollectionRow, 'rowId' | 'revision'>,
        data?: unknown,
        place?: RestorePlace,
      ) =>
        restore({
          variables: {
            id: row.rowId,
            revision: row.revision,
            data: data === undefined ? null : collection.fields.parse(data),
            ...restoreVariables(place),
          },
        }).then(listChanged),
      /** Deletes a deleted item that is not live for good. */
      purge: (row: Pick<CollectionRow, 'rowId' | 'revision'>) =>
        purge(evicting(row)).then(listChanged),
      unpublish: (row: Pick<CollectionRow, 'rowId'>) =>
        unpublish({ variables: { id: row.rowId } }),
      /** Moves a row between its new neighbors; past the loaded rows it reads the next key first. */
      async move(
        { row, previous, next }: RowReorder<CollectionRow>,
        hasNextPage: boolean,
      ) {
        const upper =
          next === null && previous !== null && hasNextPage
            ? await followingOrderIndex(client, collection.name, previous.rowId)
            : (next?.orderIndex ?? null)
        const orderIndex = orderIndexBetween(
          previous?.orderIndex ?? null,
          upper,
        )
        const id = itemCacheId(client.cache, row.rowId)
        client.cache.modify({ id, fields: { orderIndex: () => orderIndex } })
        try {
          await moveItem({ variables: { id: row.rowId, orderIndex } })
        } catch (error) {
          client.cache.modify({
            id,
            fields: { orderIndex: () => row.orderIndex },
          })
          throw error
        }
      },
    }
  }, [
    client,
    collection,
    onListChanged,
    create,
    update,
    remove,
    restore,
    purge,
    unpublish,
    moveItem,
  ])
}

export type CollectionMutations = ReturnType<typeof useCollectionMutations>
