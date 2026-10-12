'use client'

import { useEffect, useState } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient, useSubscription } from '@apollo/client/react'
import { noop } from 'es-toolkit'

import {
  PublishChangedSubscription,
  PublishOperationChangedSubscription,
} from '#cms/publish/operations.js'
import {
  ContentCollectionChangedSubscription,
  ContentCollectionItemsCountQuery,
} from '#content/collections/operations.js'
import { createBurstScheduler } from '#utils/burst-scheduler.js'

import {
  CollectionGridItemsQuery,
  CollectionItemCountQuery,
  DeletedCollectionItemsQuery,
} from './operations.js'

type Changed = Set<string> | 'all'

/** How collection refreshes gather a burst of changes. */
export const COLLECTION_REFRESH_BURST = { quietMs: 300, maxWaitMs: 2000 }

const LIST_QUERIES = [
  CollectionGridItemsQuery,
  ContentCollectionItemsCountQuery,
  DeletedCollectionItemsQuery,
]

/** Refetches the active item lists of the changed collections, or of every collection, and the counts of changed ones; a publish never changes draft counts. */
function refetchCollections(client: ApolloClient, changed: Changed) {
  if (changed === 'all') {
    client.refetchQueries({ include: LIST_QUERIES }).catch(noop)
    return
  }
  client
    .refetchQueries({
      include: LIST_QUERIES,
      onQueryUpdated: (query) =>
        changed.has(String(query.variables?.['collection'])),
    })
    .catch(noop)
  for (const name of changed) {
    client
      .query({
        query: CollectionItemCountQuery,
        variables: { name },
        fetchPolicy: 'network-only',
      })
      .catch(noop)
  }
}

/** Collects which collections changed in a burst and refetches only their lists and counts; publish events touch every collection. */
function createRefresh(client: ApolloClient) {
  let changed: Changed = new Set()
  const burst = createBurstScheduler(() => {
    const refetch = changed
    changed = new Set()
    refetchCollections(client, refetch)
  }, COLLECTION_REFRESH_BURST)
  return {
    all() {
      changed = 'all'
      burst.schedule()
    },
    collection(name: string) {
      if (changed !== 'all') changed.add(name)
      burst.schedule()
    },
    cancel: burst.cancel,
  }
}

/** Calls `onChange` with the collection a draft, publish operation or collection write changed, or without one once a publish applies. */
export function useCollectionChanges(onChange: (name?: string) => void) {
  useSubscription(PublishOperationChangedSubscription, {
    ignoreResults: true,
    onData({ data }) {
      const name = data.data?.publishOperationChanged?.affectedCollection
      if (name) onChange(name)
    },
  })
  useSubscription(PublishChangedSubscription, {
    ignoreResults: true,
    onData({ data }) {
      if (data.data?.publishChanged?.publish?.status === 'applied') {
        onChange()
      }
    },
  })
  useSubscription(ContentCollectionChangedSubscription, {
    ignoreResults: true,
    onData({ data }) {
      const name = data.data?.collectionChanged?.collection?.name
      if (name) onChange(name)
    },
  })
}

/** Refetches the listed items and counts once per burst of draft, publish and collection changes, e.g. by other editors. Returns the scheduler for a collection's own list changes. */
export function useCollectionRefresh() {
  const client = useApolloClient()
  const [refresh] = useState(() => createRefresh(client))
  useEffect(() => refresh.cancel, [refresh])
  useCollectionChanges((name) => {
    if (name === undefined) refresh.all()
    else refresh.collection(name)
  })
  return refresh.collection
}
