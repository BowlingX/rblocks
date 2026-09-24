import { Component, Folder } from 'lucide-react'

import { storedTreeIcon } from '#cms/tree-core'

import type { SymbolTreeNode } from './data-source.js'

export const getSymbolNodeIcon = (node: SymbolTreeNode) =>
  storedTreeIcon(node.icon) ??
  (node.nodeType === 'folder' ? <Folder /> : <Component />)
