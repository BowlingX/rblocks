'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'

/** How often each collection's items changed, per Apollo client, for views that read items outside the refetched lists. */
interface CollectionVersions {
  get: (name: string) => number
  bump: (changed: ReadonlySet<string> | 'all') => void
  subscribe: (listener: () => void) => () => void
}

const byClient = new WeakMap<ApolloClient, CollectionVersions>()

function createVersions(): CollectionVersions {
  const versions = new Map<string, number>()
  const listeners = new Set<() => void>()
  let all = 0
  return {
    get: (name) => all + (versions.get(name) ?? 0),
    bump(changed) {
      if (changed === 'all') all += 1
      else
        for (const name of changed)
          versions.set(name, (versions.get(name) ?? 0) + 1)
      for (const listener of listeners) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** The change counters of `client`'s collections. */
export function collectionVersions(client: ApolloClient) {
  const existing = byClient.get(client)
  if (existing) return existing
  const created = createVersions()
  byClient.set(client, created)
  return created
}

/** A number that grows whenever a burst of changes touches `collection`, e.g. to label its items again. */
export function useCollectionVersion(collection: string) {
  const versions = collectionVersions(useApolloClient())
  return useSyncExternalStore(
    versions.subscribe,
    () => versions.get(collection),
    () => 0,
  )
}

/** Calls `refetch` whenever `collection` changes while the query is active, e.g. for reads no list refresh covers. */
export function useRefetchOnCollectionChange(
  collection: string,
  refetch: () => unknown,
  skip: boolean,
) {
  const version = useCollectionVersion(collection)
  const seen = useRef(version)
  useEffect(() => {
    if (skip || seen.current === version) return
    seen.current = version
    void refetch()
  }, [version, skip, refetch])
}
