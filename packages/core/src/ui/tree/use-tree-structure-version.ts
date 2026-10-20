import { useCallback, useRef, useSyncExternalStore } from 'react'

import type { TreeDataSource } from './tree-data-source.js'

/** A number that changes with the structure of `dataSource`. It also counts once on subscribing, since a change between render and subscribe reaches no listener. */
export function useTreeStructureVersion(dataSource: TreeDataSource) {
  const versionRef = useRef(0)
  const subscribe = useCallback(
    (notify: () => void) => {
      if (!dataSource.subscribe) return () => {}
      const bump = () => {
        versionRef.current++
        notify()
      }
      const unsubscribe = dataSource.subscribe(bump)
      bump()
      return unsubscribe
    },
    [dataSource],
  )
  const getVersion = useCallback(() => versionRef.current, [])
  return useSyncExternalStore(subscribe, getVersion, getVersion)
}
