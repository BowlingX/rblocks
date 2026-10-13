'use client'

import { useCallback, useEffect, useState } from 'react'

import type {
  ApolloClient,
  NetworkStatus,
  ObservableQuery,
} from '@apollo/client'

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

export const COLLECTION_REFRESH_BURST = { quietMs: 300, maxWaitMs: 2000 }

const LIST_QUERIES = [
  CollectionGridItemsQuery,
  ContentCollectionItemsCountQuery,
  DeletedCollectionItemsQuery,
]

const MAX_PAGE_SIZE = 500

interface ListedRows {
  collectionItemsList?: readonly unknown[] | null
  deletedCollectionItems?: { nodes: readonly unknown[] } | null
}

function refetchShown(query: ObservableQuery) {
  const first: unknown = query.variables?.['first']
  if (typeof first !== 'number') return query.refetch()
  const data = query.getCurrentResult().data as ListedRows | undefined
  const shown =
    data?.collectionItemsList?.length ??
    data?.deletedCollectionItems?.nodes.length ??
    0
  return query.refetch({
    first: Math.min(MAX_PAGE_SIZE, Math.max(first, shown)),
  })
}

function refetchCollections(client: ApolloClient, changed: Changed) {
  client
    .refetchQueries({
      include: LIST_QUERIES,
      onQueryUpdated: (query) =>
        (changed === 'all' ||
          changed.has(String(query.variables?.['collection']))) &&
        refetchShown(query),
    })
    .catch(noop)
  if (changed === 'all') return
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

/** Calls `onBurst` once per burst of draft, publish and collection changes with the touched collections, `'all'` after a publish. Returns the scheduler for a collection's own changes. */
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

/** Refetches listed items and counts once per burst of collection changes; returns the scheduler for a collection's own changes. */
export function useCollectionRefresh() {
  const client = useApolloClient()
  return useCollectionBursts((changed) => refetchCollections(client, changed))
}

/** A grid's refresh state for a list query; a refresh reloads the collection's lists, counts and readers. */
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
