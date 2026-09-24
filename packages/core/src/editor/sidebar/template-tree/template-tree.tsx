'use client'

import { memo } from 'react'

import { FormattedMessage } from 'react-intl'

import {
  getTemplateNodeIcon,
  templateTreeDescriptor,
  useTemplateTree,
} from '#cms/template-tree'
import {
  folderOnlyNesting,
  TreeBrowserScreen,
} from '#editor/sidebar/tree-browser'
import {
  acceptTemplateMoveDrag,
  DRAG_TYPE_TEMPLATE_MOVE,
} from '#ui/dnd-constants'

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
      descriptor={templateTreeDescriptor}
      kind="template"
      canBeChildOf={folderOnlyNesting}
      getNodeIcon={getTemplateNodeIcon}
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
