import { useEffect, useRef } from 'react'

interface UseFilterAutoExpandOptions {
  filterExpandedIds: Set<string>
  expandedIds: Set<string>
  expandAncestors: (ids: string[]) => void
}

/**
 * Auto-expand ancestors of filter matches. Tracks what it expanded so clearing
 * the filter does not fight user-driven expansion, avoiding re-expand loops.
 */
export function useFilterAutoExpand({
  filterExpandedIds,
  expandedIds,
  expandAncestors,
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
        expandAncestors(needsExpansion)
      }
    } else {
      filterExpandedIdsRef.current.clear()
    }
  }, [filterExpandedIds, expandedIds, expandAncestors])
}
