import { Folder, LayoutTemplate } from 'lucide-react'

import type { TemplateTreeNode } from './data-source.js'

export const getTemplateNodeIcon = (node: TemplateTreeNode) =>
  node.nodeType === 'folder' ? <Folder /> : <LayoutTemplate />
