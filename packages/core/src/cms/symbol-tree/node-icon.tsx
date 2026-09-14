import { Component, Folder } from 'lucide-react'

import type { SymbolTreeNode } from './data-source.js'

export const getSymbolNodeIcon = (node: SymbolTreeNode) =>
  node.nodeType === 'folder' ? <Folder /> : <Component />
