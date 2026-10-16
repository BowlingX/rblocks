'use client'

import { useTree } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

export function useSymbolTree() {
  return useTree(symbolTreeDescriptor)
}
