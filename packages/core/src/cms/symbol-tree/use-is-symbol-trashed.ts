'use client'

import { useMemo } from 'react'

import type { SymbolTreeRowFragment } from '#gql/graphql.js'

import { useTreeRows } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

export function collectSymbolIds(rows: SymbolTreeRowFragment[]) {
  const ids = new Set<string>()
  for (const node of rows) {
    if ('documentId' in node && node.documentId) ids.add(node.documentId)
  }
  return ids
}

/** Tells whether a symbol is in the trash: no symbol tree node holds it. Undefined until the tree is cached. */
export function useIsSymbolTrashed() {
  const { rows } = useTreeRows(symbolTreeDescriptor, 'cache-only')
  const liveKey = useMemo(
    () => rows && [...collectSymbolIds(rows)].toSorted().join(' '),
    [rows],
  )
  return useMemo(() => {
    if (liveKey === undefined) return
    const live = new Set(liveKey.split(' '))
    return (symbolId: string) => !live.has(symbolId)
  }, [liveKey])
}
