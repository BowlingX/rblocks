'use client'

import { useMemo } from 'react'

import { useTreeRows } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

export function useSymbolNameMap() {
  const { allNodes } = useTreeRows(
    symbolTreeDescriptor,
    undefined,
    'cache-only',
  )
  return useMemo(() => {
    const map = new Map<string, string>()
    for (const node of allNodes) {
      if ('documentId' in node && node.documentId) {
        map.set(node.documentId, node.name)
      }
    }
    return map
  }, [allNodes])
}
