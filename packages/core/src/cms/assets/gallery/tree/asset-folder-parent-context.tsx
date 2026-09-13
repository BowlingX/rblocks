'use client'

import { createTreeSelectSource } from '#ui/form/tree-select'

import type { GalleryTreeNode } from './use-asset-gallery-tree.js'

export const {
  Provider: AssetFolderParentProvider,
  useSource: useAssetFolderParent,
} = createTreeSelectSource<GalleryTreeNode>('assetFolderParent')
