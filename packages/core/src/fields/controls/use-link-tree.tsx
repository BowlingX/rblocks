'use client'

import { useCallback, useMemo } from 'react'

import { documentTreeDescriptor, useDocumentNodeIcon } from '#cms/document-tree'
import {
  type DocumentTreeNode,
  createDocumentTreeDataSource,
} from '#cms/document-tree/data-source.js'
import { useTreeChangeSubscription, useTreeData } from '#cms/tree-core'
import { useTreeNodeLabel } from '#editor/sidebar/tree-browser'

import type { LinkFieldValue } from '../link/types.js'

import {
  acceptsDocumentType,
  type LinkControlOptions,
  linkMarker,
} from '../link/helpers.js'

export function useLinkTree(options: LinkControlOptions | undefined) {
  const { dataSource, rows, allNodes, loading, error } = useTreeData(
    documentTreeDescriptor,
    'cache-first',
  )
  useTreeChangeSubscription(documentTreeDescriptor, rows !== undefined)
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

  const isNodeSelectable = useCallback(
    (node: DocumentTreeNode) =>
      node.documentId !== null && acceptsDocumentType(options, node.type),
    [options],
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
