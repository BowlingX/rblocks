import { useEffect, useRef } from 'react'

import type { TreeStoreApi } from './tree-store.js'

interface UseFilterAutoExpandOptions {
  store: TreeStoreApi
  filterExpandedIds: Set<string>
  expandedIds: Set<string>
}

/**
 * Auto-expand ancestors of filter matches. Tracks what it expanded so clearing
 * the filter does not fight user-driven expansion, avoiding re-expand loops.
 */
export function useFilterAutoExpand({
  store,
  filterExpandedIds,
  expandedIds,
}: UseFilterAutoExpandOptions) {
  const filterExpandedIdsRef = useRef<Set<string>>(new Set())

  useEffect(() => {
    if (filterExpandedIds.size > 0) {
      const needsExpansion = Array.from(filterExpandedIds).filter(
        (id) => !expandedIds.has(id) && !filterExpandedIdsRef.current.has(id),
      )

      if (needsExpansion.length > 0) {
        for (const id of needsExpansion) {
          filterExpandedIdsRef.current.add(id)
        }
        store.getState().expandAncestors(needsExpansion)
      }
    } else {
      filterExpandedIdsRef.current.clear()
    }
  }, [store, filterExpandedIds, expandedIds])
}
