'use client'

import { useTree } from '#cms/tree-core'

import { templateTreeDescriptor } from './descriptor.js'

export function useTemplateTree(rootId?: string) {
  return useTree(templateTreeDescriptor, rootId)
}
