'use client'

import { useCallback, useMemo } from 'react'

import { useDocumentNodeIcon, useDocumentTreeData } from '#cms/document-tree'
import {
  type DocumentTreeNode,
  createDocumentTreeDataSource,
} from '#cms/document-tree/data-source.js'
import { useTreeNodeLabel } from '#editor/sidebar/tree-browser'

import type { LinkFieldValue } from '../link/types.js'

import { linkMarker } from '../link/helpers.js'

export interface LinkControlOptions extends Record<string, unknown> {
  documentTypes?: readonly string[]
}

export function useLinkTree(options: LinkControlOptions | undefined) {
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
  const getNodeIcon = useDocumentNodeIcon()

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

  const documentTypes = options?.documentTypes
  const isNodeSelectable = useCallback(
    (node: DocumentTreeNode) =>
      node.documentId !== null &&
      (!documentTypes || documentTypes.includes(node.type ?? '')),
    [documentTypes],
  )

  const toLinkValue = useCallback(
    (rowId: string): LinkFieldValue | null => {
      const node = resolvedDataSource.getNode(rowId)
      if (!node?.documentId || node.slugPath == null) return null
      return linkMarker(node.documentId, node.slugPath)
    },
    [resolvedDataSource],
  )

  return {
    dataSource: resolvedDataSource,
    pending,
    getNodeLabel,
    getNodeIcon,
    rowIdByDocumentId,
    defaultExpandedIds,
    isNodeSelectable,
    toLinkValue,
  }
}
