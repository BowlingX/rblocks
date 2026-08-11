'use client'

import { type ReactNode, createContext, use, useEffect, useState } from 'react'

import { type StoreApi, useStore } from 'zustand'

export function createScopedStoreContext<S>(
  createScopedStore: () => StoreApi<S>,
) {
  const Context = createContext<StoreApi<S> | null>(null)

  const mountedStores: StoreApi<S>[] = []
  let fallbackStore: StoreApi<S> | null = null

  function getFallbackStore() {
    return (fallbackStore ??= createScopedStore())
  }

  function getActiveStore() {
    return mountedStores.at(-1) ?? getFallbackStore()
  }

  function Provider({ children }: { children: ReactNode }) {
    const parent = use(Context)
    const [store] = useState(() => parent ?? createScopedStore())

    useEffect(() => {
      if (parent) return
      mountedStores.push(store)
      return () => {
        const index = mountedStores.lastIndexOf(store)
        if (index !== -1) mountedStores.splice(index, 1)
      }
    }, [parent, store])

    return <Context.Provider value={store}>{children}</Context.Provider>
  }

  function useStoreApi() {
    return use(Context) ?? getFallbackStore()
  }

  function useScopedStore<T>(selector: (state: S) => T) {
    return useStore(useStoreApi(), selector)
  }

  return { Provider, useStoreApi, useScopedStore, getActiveStore }
}
