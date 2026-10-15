'use client'

import { useTree } from '#cms/tree-core'

import { templateTreeDescriptor } from './descriptor.js'

export function useTemplateTree() {
  return useTree(templateTreeDescriptor)
}
