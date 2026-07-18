'use client'

import { useTreeChangeSubscription, useTreeRows } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

export function useSymbolTreeSubscription() {
  const { subscribeToMore } = useTreeRows(
    symbolTreeDescriptor,
    undefined,
    'cache-first',
  )
  useTreeChangeSubscription(symbolTreeDescriptor, subscribeToMore)
}

export const SymbolTreeLiveCache = () => {
  useSymbolTreeSubscription()
  return null
}
