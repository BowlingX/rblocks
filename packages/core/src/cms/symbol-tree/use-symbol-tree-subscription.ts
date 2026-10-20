'use client'

import { useTreeChangeSubscription, useTreeRows } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

export function useSymbolTreeSubscription() {
  const { rows } = useTreeRows(symbolTreeDescriptor, 'cache-first')
  useTreeChangeSubscription(symbolTreeDescriptor, rows !== undefined)
}

export const SymbolTreeLiveCache = () => {
  useSymbolTreeSubscription()
  return null
}
