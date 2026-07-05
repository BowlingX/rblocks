'use client'

import { useCallback, useMemo } from 'react'

import { File, Folder } from 'lucide-react'

import { useDocumentTreeData } from '#cms/document-tree'
import {
  type DocumentTreeNode,
  createDocumentTreeDataSource,
} from '#cms/document-tree/data-source.js'
import { useTreeNodeLabel } from '#editor/sidebar/tree-browser'

import type { LinkFieldValue } from '../link/types.js'

export const getNodeIcon = (node: DocumentTreeNode) =>
  node.nodeType === 'folder' ? <Folder /> : <File />

export const isNodeSelectable = (node: DocumentTreeNode) =>
  node.documentId !== null

export function useLinkTree() {
  const { dataSource, allNodes, loading, error } = useDocumentTreeData(
    undefined,
    'cache-first',
  )
  const pending = loading || error !== undefined
  const resolvedDataSource = useMemo(
    () => dataSource ?? createDocumentTreeDataSource([]),
    [dataSource],
  )
  const getNodeLabel = useTreeNodeLabel()

  const rowIdByDocumentId = useMemo(() => {
    const map = new Map<string, string>()
    for (const node of allNodes) {
      if (node.__typename === 'PageNode' && node.documentId) {
        map.set(node.documentId, node.rowId)
      }
    }
    return map
  }, [allNodes])

  const defaultExpandedIds = useMemo(() => {
    const parents = new Set<string>()
    for (const node of allNodes) {
      if (node.parentId) parents.add(node.parentId)
    }
    return [...parents]
  }, [allNodes])

  const toLinkValue = useCallback(
    (rowId: string): LinkFieldValue | null => {
      const node = resolvedDataSource.getNode(rowId)
      if (!node?.documentId || !node.slugPath) return null
      return { $link: true, id: node.documentId, slugPath: node.slugPath }
    },
    [resolvedDataSource],
  )

  return {
    dataSource: resolvedDataSource,
    pending,
    getNodeLabel,
    rowIdByDocumentId,
    defaultExpandedIds,
    toLinkValue,
  }
}
