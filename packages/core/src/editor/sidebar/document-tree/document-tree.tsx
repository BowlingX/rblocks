'use client'

import { memo } from 'react'

import { FormattedMessage } from 'react-intl'

import {
  documentTreeDescriptor,
  useDocumentNodeIcon,
  useDocumentTree,
} from '#cms/document-tree'
import {
  documentNesting,
  documentNestingType,
  TreeBrowserScreen,
} from '#editor/sidebar/tree-browser'
import { acceptDocMoveDrag, DRAG_TYPE_DOC_MOVE } from '#ui/dnd-constants'

interface DocumentTreeProps {
  /** Currently-selected document-tree row ID (UUID), if any. */
  selectedId?: string | null
  onSelect?: (rowId: string | null) => void
  /** Optional root node to scope the fetched subtree. */
  rootId?: string
}

export const DocumentTree = memo(function DocumentTree({
  selectedId,
  onSelect,
  rootId,
}: DocumentTreeProps) {
  const tree = useDocumentTree(rootId)
  const getNodeIcon = useDocumentNodeIcon()
  return (
    <TreeBrowserScreen
      tree={tree}
      descriptor={documentTreeDescriptor}
      kind="document"
      canBeChildOf={documentNesting}
      nestingTypeOf={documentNestingType}
      getNodeIcon={getNodeIcon}
      dragMoveType={DRAG_TYPE_DOC_MOVE}
      acceptDrag={acceptDocMoveDrag}
      withHistory
      emptyMessage={
        <FormattedMessage defaultMessage="Could not load the document tree." />
      }
      selectedId={selectedId}
      onSelect={onSelect}
    />
  )
})
