'use client'

import { useTree } from '#cms/tree-core'

import { type DocumentTreeNode } from './data-source.js'
import { documentTreeDescriptor } from './descriptor.js'

export function useDocumentTree() {
  return useTree(documentTreeDescriptor)
}

export type { DocumentTreeNode }
