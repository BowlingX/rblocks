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
  ContentCollectionItemsQuery,
} from '#content/collections/operations.js'
import { createBurstScheduler } from '#utils/burst-scheduler.js'

import { CollectionCountsQuery } from './operations.js'

/** Refetches the active item lists and counts of the collections `matches` accepts, and the counts of all collections. */
function refetchCollections(
  client: ApolloClient,
  matches: (collection: string) => boolean,
) {
  client
    .refetchQueries({
      include: [
        ContentCollectionItemsQuery,
        ContentCollectionItemsCountQuery,
        CollectionCountsQuery,
      ],
      onQueryUpdated: (query) => {
        const collection = query.variables?.['collection']
        return collection === undefined || matches(String(collection))
      },
    })
    .catch(noop)
}

/** Collects which collections changed in a burst and refetches only their lists and counts; publish events touch every collection. */
function createRefresh(client: ApolloClient) {
  let changed: Set<string> | 'all' = new Set()
  const burst = createBurstScheduler(
    () => {
      const refetch = changed
      changed = new Set()
      refetchCollections(
        client,
        (name) => refetch === 'all' || refetch.has(name),
      )
    },
    { quietMs: 300, maxWaitMs: 2000 },
  )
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

/** Refetches the listed items and counts once per burst of draft, publish and collection changes, e.g. by other editors. Returns the scheduler for a collection's own list changes. */
export function useCollectionRefresh() {
  const client = useApolloClient()
  const [refresh] = useState(() => createRefresh(client))
  useEffect(() => refresh.cancel, [refresh])

  useSubscription(PublishOperationChangedSubscription, {
    onData: refresh.all,
  })
  useSubscription(PublishChangedSubscription, {
    onData({ data }) {
      if (data.data?.publishChanged?.publish?.status === 'applied') {
        refresh.all()
      }
    },
  })
  useSubscription(ContentCollectionChangedSubscription, {
    onData({ data }) {
      const name = data.data?.collectionChanged?.collection?.name
      if (name) refresh.collection(name)
    },
  })
  return refresh.collection
}
