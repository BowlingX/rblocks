'use client'

import { useTree } from '#cms/tree-core'

import { assetTreeDescriptor } from './descriptor.js'

export function useAssetTree() {
  return useTree(assetTreeDescriptor)
}
