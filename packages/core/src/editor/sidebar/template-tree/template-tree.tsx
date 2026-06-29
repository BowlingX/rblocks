'use client'

import { memo } from 'react'

import { Folder, LayoutTemplate } from 'lucide-react'
import { FormattedMessage } from 'react-intl'

import { type TemplateTreeNode, useTemplateTree } from '#cms/template-tree'
import {
  folderOnlyNesting,
  TreeBrowserScreen,
} from '#editor/sidebar/tree-browser'
import {
  acceptTemplateMoveDrag,
  DRAG_TYPE_TEMPLATE_MOVE,
} from '#ui/dnd-constants'

const getNodeIcon = (node: TemplateTreeNode) =>
  node.nodeType === 'folder' ? <Folder /> : <LayoutTemplate />

interface TemplateTreeProps {
  /** Currently-selected template-tree row ID (UUID), if any. */
  selectedId?: string | null
  onSelect?: (rowId: string | null) => void
  /** Optional root node to scope the fetched subtree. */
  rootId?: string
}

export const TemplateTree = memo(function TemplateTree({
  selectedId,
  onSelect,
  rootId,
}: TemplateTreeProps) {
  const tree = useTemplateTree(rootId)
  return (
    <TreeBrowserScreen
      tree={tree}
      stateKey="templates"
      canBeChildOf={folderOnlyNesting}
      getNodeIcon={getNodeIcon}
      dragMoveType={DRAG_TYPE_TEMPLATE_MOVE}
      acceptDrag={acceptTemplateMoveDrag}
      emptyMessage={
        <FormattedMessage defaultMessage="Could not load the templates." />
      }
      selectedId={selectedId}
      onSelect={onSelect}
    />
  )
})
