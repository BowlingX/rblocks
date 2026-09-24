import { Folder, LayoutTemplate } from 'lucide-react'

import { storedTreeIcon } from '#cms/tree-core'

import type { TemplateTreeNode } from './data-source.js'

export const getTemplateNodeIcon = (node: TemplateTreeNode) =>
  storedTreeIcon(node.icon) ??
  (node.nodeType === 'folder' ? <Folder /> : <LayoutTemplate />)
