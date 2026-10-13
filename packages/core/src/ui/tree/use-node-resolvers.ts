import { type ReactNode, useCallback, useMemo } from 'react'

import type { TreeDataSource, TreeNode } from './tree-data-source.js'

interface UseNodeResolversOptions<TNode extends TreeNode> {
  getNodeLabel: (node: TNode) => string
  getNodeIcon?: (node: TNode) => ReactNode
  getNodeDescription?: (node: TNode) => ReactNode
  canRename?: (node: TNode) => boolean
  onRename?: (nodeId: string, newLabel: string) => void
  readOnly?: boolean
}

const NEVER_RENAME = () => false

/** A node renderer as one taking node ids; undefined without a renderer. */
function byId<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  render: ((node: TNode) => ReactNode) | undefined,
) {
  if (!render) return
  return (nodeId: string) => {
    const node = dataSource.getNode(nodeId)
    return node ? render(node) : null
  }
}

/**
 * Wrap the node-level `getNodeLabel` / `getNodeIcon` / `getNodeDescription` / `canRename` props into
 * id-based resolvers backed by the data source.
 */
export function useNodeResolvers<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  {
    getNodeLabel,
    getNodeIcon,
    getNodeDescription,
    canRename,
    onRename,
    readOnly,
  }: UseNodeResolversOptions<TNode>,
) {
  const getNodeLabelById = useCallback(
    (nodeId: string) => {
      const node = dataSource.getNode(nodeId)
      return node ? getNodeLabel(node) : nodeId
    },
    [dataSource, getNodeLabel],
  )

  const getNodeIconById = useMemo(
    () => byId(dataSource, getNodeIcon),
    [dataSource, getNodeIcon],
  )
  const getNodeDescriptionById = useMemo(
    () => byId(dataSource, getNodeDescription),
    [dataSource, getNodeDescription],
  )

  const canRenameById = useMemo(() => {
    if (readOnly) return NEVER_RENAME
    if (!onRename) return
    if (!canRename) return () => true
    return (nodeId: string) => {
      const node = dataSource.getNode(nodeId)
      return node ? canRename(node) : false
    }
  }, [canRename, dataSource, onRename, readOnly])

  return {
    getNodeLabel: getNodeLabelById,
    getNodeIcon: getNodeIconById,
    getNodeDescription: getNodeDescriptionById,
    canRenameById,
  }
}
