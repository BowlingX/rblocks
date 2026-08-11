'use client'

import { memo, useCallback } from 'react'

import { Component, Folder } from 'lucide-react'
import { FormattedMessage } from 'react-intl'

import { type SymbolTreeNode, useSymbolTree } from '#cms/symbol-tree'
import {
  folderOnlyNesting,
  TreeBrowserScreen,
} from '#editor/sidebar/tree-browser'
import {
  acceptSymbolMoveDrag,
  DRAG_TYPE_SYMBOL_MOVE,
  DRAG_TYPE_SYMBOL_REF,
} from '#ui/dnd-constants'

import { useEditorStore } from '../../editor-store-context.js'

const getNodeIcon = (node: SymbolTreeNode) =>
  node.nodeType === 'folder' ? <Folder /> : <Component />

const getNodeDragData = (node: SymbolTreeNode): Record<string, string> =>
  node.nodeType === 'symbol' && node.documentId
    ? { [DRAG_TYPE_SYMBOL_REF]: node.documentId }
    : {}

interface SymbolTreeProps {
  /** Currently-selected symbol-tree row ID (UUID), if any. */
  selectedId?: string | null
  onSelect?: (rowId: string | null) => void
  /** Optional root node to scope the fetched subtree. */
  rootId?: string
}

export const SymbolTree = memo(function SymbolTree({
  selectedId,
  onSelect,
  rootId,
}: SymbolTreeProps) {
  const tree = useSymbolTree(rootId)
  const setDraggedSymbol = useEditorStore((s) => s.setDraggedSymbol)

  const handleDragStartNode = useCallback(
    (rowId: string) => {
      const node = tree.dataSource?.getNode(rowId)
      if (node?.nodeType === 'symbol' && node.documentId) {
        setDraggedSymbol({ symbolId: node.documentId, name: node.name })
      }
    },
    [tree.dataSource, setDraggedSymbol],
  )

  const handleDragEnd = useCallback(
    () => setDraggedSymbol(null),
    [setDraggedSymbol],
  )

  return (
    <TreeBrowserScreen
      tree={tree}
      stateKey="symbols"
      canBeChildOf={folderOnlyNesting}
      getNodeIcon={getNodeIcon}
      dragMoveType={DRAG_TYPE_SYMBOL_MOVE}
      acceptDrag={acceptSymbolMoveDrag}
      getNodeDragData={getNodeDragData}
      onDragStartNode={handleDragStartNode}
      onDragEnd={handleDragEnd}
      withHistory
      emptyMessage={
        <FormattedMessage defaultMessage="Could not load the symbol library." />
      }
      selectedId={selectedId}
      onSelect={onSelect}
    />
  )
})
