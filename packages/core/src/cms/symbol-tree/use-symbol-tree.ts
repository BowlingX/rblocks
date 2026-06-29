'use client'

import { useTree } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

export function useSymbolTree(rootId?: string) {
  return useTree(symbolTreeDescriptor, rootId)
}
