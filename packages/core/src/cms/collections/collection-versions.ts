'use client'

import { useEffect, useSyncExternalStore } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'

interface CollectionVersions {
  get: (name: string) => number
  bump: (changed: ReadonlySet<string> | 'all') => void
  subscribe: (listener: () => void) => () => void
}

const byClient = new WeakMap<ApolloClient, CollectionVersions>()
const readAt = new WeakMap<ApolloClient, Map<string, number>>()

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

/** A number that grows whenever a burst of changes touches `collection`. */
export function useCollectionVersion(collection: string) {
  const versions = collectionVersions(useApolloClient())
  return useSyncExternalStore(
    versions.subscribe,
    () => versions.get(collection),
    () => 0,
  )
}

/** Calls `refetch` while the query is active whenever `collection` changed since the result cached under `key` was read, also when the query mounts after the change. */
export function useRefetchOnCollectionChange(
  collection: string,
  key: string,
  refetch: () => unknown,
  skip: boolean,
) {
  const client = useApolloClient()
  const version = useCollectionVersion(collection)
  useEffect(() => {
    if (skip) return
    const reads = readAt.get(client) ?? new Map<string, number>()
    readAt.set(client, reads)
    const read = reads.get(key)
    reads.set(key, version)
    if (read !== undefined && read !== version) void refetch()
  }, [client, key, version, skip, refetch])
}
