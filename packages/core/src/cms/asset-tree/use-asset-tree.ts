'use client'

import { useTree } from '#cms/tree-core'

import { assetTreeDescriptor } from './descriptor.js'

export function useAssetTree(rootId?: string) {
  return useTree(assetTreeDescriptor, rootId)
}
