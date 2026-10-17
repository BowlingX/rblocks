'use client'

import { useCallback, useRef } from 'react'

import type {
  ApolloClient,
  NetworkStatus,
  ObservableQuery,
} from '@apollo/client'

import { useApolloClient, useSubscription } from '@apollo/client/react'
import { noop } from 'es-toolkit'
import { getOperationAST } from 'graphql'

import type { DataGridRefresh } from '#ui/data-grid'

import { useOnSocketReconnect } from '#cms/apollo/socket-reconnected.js'
import { isRefreshing } from '#cms/apollo/use-query-refresh.js'
import {
  PublishChangedSubscription,
  PublishOperationChangedSubscription,
} from '#cms/publish/operations.js'
import {
  ContentCollectionChangedSubscription,
  ContentCollectionItemsCountQuery,
} from '#content/collections/operations.js'
import { useBurstScheduler } from '#utils/use-burst-scheduler.js'

import { collectionVersions } from './collection-versions.js'
import {
  CollectionGridItemsQuery,
  CollectionItemCountQuery,
  DeletedCollectionItemsQuery,
} from './operations.js'

type Changed = Set<string> | 'all'

export const COLLECTION_REFRESH_BURST = { quietMs: 300, maxWaitMs: 2000 }

const LIST_QUERY_NAMES = new Set(
  [
    CollectionGridItemsQuery,
    ContentCollectionItemsCountQuery,
    DeletedCollectionItemsQuery,
  ].map((query) => getOperationAST(query)?.name?.value),
)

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
      include: 'active',
      onQueryUpdated: (query) =>
        LIST_QUERY_NAMES.has(query.queryName) &&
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

function useCollectionChanges(onChange: (name?: string) => void) {
  useOnSocketReconnect(() => onChange())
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
      const status = data.data?.publishChanged?.publish?.status
      if (status === 'pending' || status === 'applied') onChange()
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
  const changed = useRef<Changed>(new Set())
  const schedule = useBurstScheduler(() => {
    const touched = changed.current
    changed.current = new Set()
    collectionVersions(client).bump(touched)
    onBurst(touched)
  }, COLLECTION_REFRESH_BURST)
  const note = useCallback(
    (name?: string) => {
      if (name === undefined) changed.current = 'all'
      else if (changed.current !== 'all') changed.current.add(name)
      schedule()
    },
    [schedule],
  )
  useCollectionChanges(note)
  return note as (name: string) => void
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
