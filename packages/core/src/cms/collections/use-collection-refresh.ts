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

/** Collects which collections changed in a burst and refetches only their lists and counts; publish events touch every collection. */
function createRefresh(client: ApolloClient) {
  let changed: Set<string> | 'all' = new Set()
  const burst = createBurstScheduler(
    () => {
      const refetch = changed
      changed = new Set()
      client
        .refetchQueries({
          include: [
            ContentCollectionItemsQuery,
            ContentCollectionItemsCountQuery,
          ],
          onQueryUpdated: (query) =>
            refetch === 'all' ||
            refetch.has(String(query.variables?.['collection'])),
        })
        .catch(noop)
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

/** Refetches the listed items and counts once per burst of draft, publish and collection changes, e.g. by other editors. */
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
}
