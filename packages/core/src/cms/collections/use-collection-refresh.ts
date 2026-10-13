'use client'

import { useCallback, useEffect, useState } from 'react'

import type { ApolloClient, NetworkStatus } from '@apollo/client'

import { useApolloClient, useSubscription } from '@apollo/client/react'
import { noop } from 'es-toolkit'

import type { DataGridRefresh } from '#ui/data-grid'

import { isRefreshing } from '#cms/apollo/use-query-refresh.js'
import {
  PublishChangedSubscription,
  PublishOperationChangedSubscription,
} from '#cms/publish/operations.js'
import {
  ContentCollectionChangedSubscription,
  ContentCollectionItemsCountQuery,
} from '#content/collections/operations.js'
import { createBurstScheduler } from '#utils/burst-scheduler.js'

import { collectionVersions } from './collection-versions.js'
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

/** Gathers which collections changed in a burst, then bumps their versions and hands them to the handler; publish events touch every collection. */
function createBursts(client: ApolloClient) {
  let changed: Changed = new Set()
  let handle: (touched: Changed) => void = noop
  const burst = createBurstScheduler(() => {
    const touched = changed
    changed = new Set()
    collectionVersions(client).bump(touched)
    handle(touched)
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
    handleWith(next: (touched: Changed) => void) {
      handle = next
    },
    cancel: burst.cancel,
  }
}

/** Calls `onChange` with the collection a draft, publish operation or collection write changed, or without one once a publish applies. */
function useCollectionChanges(onChange: (name?: string) => void) {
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

/** Calls `onBurst` once per burst of draft, publish and collection changes, e.g. by other editors, with the collections they touched or `'all'` after a publish, after bumping their versions. Returns the scheduler for a collection's own changes. */
export function useCollectionBursts(onBurst: (changed: Changed) => void) {
  const client = useApolloClient()
  const [bursts] = useState(() => createBursts(client))
  useEffect(() => bursts.handleWith(onBurst), [bursts, onBurst])
  useEffect(() => bursts.cancel, [bursts])
  useCollectionChanges((name) => {
    if (name === undefined) bursts.all()
    else bursts.collection(name)
  })
  return bursts.collection
}

/** Refetches the listed items and counts once per burst of collection changes. Returns the scheduler for a collection's own list changes. */
export function useCollectionRefresh() {
  const client = useApolloClient()
  return useCollectionBursts((changed) => refetchCollections(client, changed))
}

/** A list query's background reload, and a refresh of the collection's lists, counts and readers, e.g. for a grid's refresh button. */
export function useListRefresh(
  collection: string,
  query: { loading: boolean; networkStatus: NetworkStatus },
  shown: boolean,
): DataGridRefresh {
  const client = useApolloClient()
  const onRefresh = useCallback(() => {
    const changed = new Set([collection])
    collectionVersions(client).bump(changed)
    refetchCollections(client, changed)
  }, [client, collection])
  return { isRefreshing: isRefreshing(query, shown), onRefresh }
}
