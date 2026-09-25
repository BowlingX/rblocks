'use client'

import { useTreeChangeSubscription, useTreeRows } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

export function useSymbolTreeSubscription() {
  useTreeRows(symbolTreeDescriptor, undefined, 'cache-first')
  useTreeChangeSubscription(symbolTreeDescriptor)
}

export const SymbolTreeLiveCache = () => {
  useSymbolTreeSubscription()
  return null
}
