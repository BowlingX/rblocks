import type { ApolloCache, ApolloClient } from '@apollo/client'

import type { RowReorder } from '#ui/data-grid'

import { orderIndexBetween } from '#cms/tree-order'
import {
  ContentCollectionItemFragment,
  ContentCollectionItemsQuery,
  ContentCollectionPageItemFragment,
  ContentMoveCollectionItemMutation,
} from '#content/collections/operations.js'
import { useFragment as unmask } from '#gql/fragment-masking.js'

import type { CollectionRow } from './collection-row.js'

export const itemCacheId = (cache: ApolloCache, rowId: string) =>
  cache.identify({ __typename: 'CollectionItem', rowId })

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

/** Moves a row between its new neighbours, past the last loaded row up to the next page's first item; a failed move restores the cached order. */
export async function moveCollectionItem(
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
