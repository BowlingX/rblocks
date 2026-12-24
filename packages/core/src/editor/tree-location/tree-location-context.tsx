'use client'

import type { ReactNode } from 'react'

import type { TreeSelectSource } from '#ui/form/tree-select'
import type { TreeDataSource, TreeNode } from '#ui/tree'

import { createTreeSelectSource } from '#ui/form/tree-select'

export interface TreeLocationNode extends TreeNode {
  name: string
  slug: string | null
  /** Null for a node that is no part of a path, such as a page folder. */
  slugPath: string | null
  nodeType: string
}

/** The tree a node can be placed into; method syntax keeps the per-tree node types assignable. */
export interface TreeLocationSource {
  dataSource: TreeDataSource<TreeLocationNode>
  rootIcon: ReactNode
  getNodeIcon(node: TreeLocationNode): ReactNode
  isNodeSelectable(node: TreeLocationNode): boolean
}

export interface TreeLocationValue extends TreeSelectSource<TreeLocationNode> {
  getNodeIcon(node: TreeLocationNode): ReactNode
  isNodeSelectable(node: TreeLocationNode): boolean
}

export const { Provider: TreeLocationProvider, useSource: useTreeLocation } =
  createTreeSelectSource<TreeLocationNode, TreeLocationValue>('treeLocation')
