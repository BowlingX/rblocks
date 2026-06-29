'use client'

import { useTree } from '#cms/tree-core'

import { type DocumentTreeNode } from './data-source.js'
import { documentTreeDescriptor } from './descriptor.js'

export function useDocumentTree(rootId?: string) {
  return useTree(documentTreeDescriptor, rootId)
}

export type { DocumentTreeNode }
