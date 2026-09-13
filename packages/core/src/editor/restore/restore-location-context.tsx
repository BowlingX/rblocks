'use client'

import type { DocumentTreeNode } from '#cms/document-tree'

import { createTreeSelectSource } from '#ui/form/tree-select'

export const {
  Provider: RestoreLocationProvider,
  useSource: useRestoreLocation,
} = createTreeSelectSource<DocumentTreeNode>('restoreLocation')
