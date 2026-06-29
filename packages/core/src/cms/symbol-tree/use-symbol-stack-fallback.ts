'use client'

import { useEffect, useMemo } from 'react'

import { useTreeData } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

/**
 * Falls back (via `onMissing`) when a symbol in the current navigation path no
 * longer exists in the symbol tree — e.g. it was deleted, or the URL deep-links
 * to a since-removed symbol. Waits for the tree query to finish loading so a
 * valid symbol isn't dropped mid-load.
 */
export function useSymbolStackFallback(
  symbolStack: string[],
  onMissing: () => void,
) {
  const { allNodes, loading } = useTreeData(symbolTreeDescriptor)

  const existing = useMemo(() => {
    const set = new Set<string>()
    for (const node of allNodes) {
      if ('documentId' in node && node.documentId) set.add(node.documentId)
    }
    return set
  }, [allNodes])

  useEffect(() => {
    if (loading || symbolStack.length === 0) return
    if (symbolStack.some((id) => !existing.has(id))) onMissing()
  }, [loading, symbolStack, existing, onMissing])
}
