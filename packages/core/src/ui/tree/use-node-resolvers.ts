import { type ReactNode, useCallback, useMemo } from 'react'

import type { TreeDataSource, TreeNode } from './tree-data-source.js'

interface UseNodeResolversOptions<TNode extends TreeNode> {
  getNodeLabel: (node: TNode) => string
  getNodeIcon?: (node: TNode) => ReactNode
  canRename?: (node: TNode) => boolean
  onRename?: (nodeId: string, newLabel: string) => void
}

/**
 * Wrap the node-level `getNodeLabel` / `getNodeIcon` / `canRename` props into
 * id-based resolvers backed by the data source.
 */
export function useNodeResolvers<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  {
    getNodeLabel,
    getNodeIcon,
    canRename,
    onRename,
  }: UseNodeResolversOptions<TNode>,
) {
  const getNodeLabelById = useCallback(
    (nodeId: string): string => {
      const node = dataSource.getNode(nodeId)
      return node ? getNodeLabel(node) : nodeId
    },
    [dataSource, getNodeLabel],
  )

  const getNodeIconById = useMemo(() => {
    if (!getNodeIcon) return
    return (nodeId: string): ReactNode => {
      const node = dataSource.getNode(nodeId)
      return node ? getNodeIcon(node) : null
    }
  }, [dataSource, getNodeIcon])

  const canRenameById = useMemo(() => {
    if (!onRename) return
    if (!canRename) return () => true
    return (nodeId: string): boolean => {
      const node = dataSource.getNode(nodeId)
      return node ? canRename(node) : false
    }
  }, [canRename, dataSource, onRename])

  return {
    getNodeLabel: getNodeLabelById,
    getNodeIcon: getNodeIconById,
    canRenameById,
  }
}
