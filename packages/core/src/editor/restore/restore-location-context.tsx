'use client'

import type { ReactNode } from 'react'

import type { TreeSelectSource } from '#ui/form/tree-select'
import type { TreeDataSource, TreeNode } from '#ui/tree'

import { createTreeSelectSource } from '#ui/form/tree-select'

export interface RestoreLocationNode extends TreeNode {
  name: string
  slug: string | null
  nodeType: string
}

/** The tree a deleted item can be re-homed into; method syntax keeps the per-tree node types assignable. */
export interface RestoreLocationSource {
  dataSource: TreeDataSource<RestoreLocationNode>
  getNodeIcon(node: RestoreLocationNode): ReactNode
  isNodeSelectable(node: RestoreLocationNode): boolean
}

export interface RestoreLocationValue extends TreeSelectSource<RestoreLocationNode> {
  getNodeIcon(node: RestoreLocationNode): ReactNode
  isNodeSelectable(node: RestoreLocationNode): boolean
}

export const {
  Provider: RestoreLocationProvider,
  useSource: useRestoreLocation,
} = createTreeSelectSource<RestoreLocationNode, RestoreLocationValue>(
  'restoreLocation',
)
