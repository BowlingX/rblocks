'use client'

import { memo, useCallback } from 'react'

import { Ellipsis, File, Folder } from 'lucide-react'
import { FormattedMessage, useIntl } from 'react-intl'

import { type DocumentTreeNode } from '#cms/document-tree'
import { acceptDocMoveDrag, DRAG_TYPE_DOC_MOVE } from '#ui/dnd-constants'
import { IconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'
import { Tree } from '#ui/tree'

import { messages } from './document-tree.lang.js'
import styles from './styles.module.css'
import { useDocumentTreeView } from './use-document-tree-view.js'

const getNodeIcon = (node: DocumentTreeNode) =>
  node.nodeType === 'folder' ? <Folder /> : <File />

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
  const intl = useIntl()
  const view = useDocumentTreeView({ rootId, onSelect })
  const { handleDelete } = view

  const nodeLabel = useCallback(
    (node: DocumentTreeNode) =>
      node.name.trim() || node.slug || intl.formatMessage(messages.untitled),
    [intl],
  )

  const renderNodeActions = useCallback(
    (nodeId: string) => (
      <Menu.Root>
        <Menu.Trigger
          render={
            <IconButton
              variant="ghost"
              size="sm"
              aria-label={intl.formatMessage(messages.nodeActions)}
            />
          }
        >
          <Ellipsis size={14} />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              {/* oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop */}
              <Menu.Item onClick={() => handleDelete(nodeId)}>
                <FormattedMessage defaultMessage="Delete" />
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ),
    [handleDelete, intl],
  )

  if (!view.tree.dataSource) {
    return view.tree.loading ? (
      <DocumentTreeSkeleton />
    ) : (
      <div className={styles['empty']}>
        <FormattedMessage defaultMessage="Could not load the document tree." />
      </div>
    )
  }

  return (
    <div className={styles['root']}>
      <div className={styles['body']}>
        <Tree
          dataSource={view.tree.dataSource}
          getNodeLabel={nodeLabel}
          getNodeIcon={getNodeIcon}
          selectedId={selectedId ?? null}
          onSelectChange={view.handleSelect}
          onRename={view.handleRename}
          defaultExpandedIds={view.defaultExpandedIds}
          onExpandedChange={view.setExpandedIds}
          renderNodeActions={renderNodeActions}
          showSearch
          enableDragDrop
          canDrag={view.canDrag}
          canDrop={view.canDrop}
          dragMoveType={DRAG_TYPE_DOC_MOVE}
          acceptDrag={acceptDocMoveDrag}
          onDrop={view.handleDrop}
        />
      </div>
    </div>
  )
})

function DocumentTreeSkeleton() {
  return (
    <div className={styles['skeleton']} aria-busy="true" aria-live="polite">
      <div className={styles['skeletonRow']} />
      <div className={styles['skeletonRow']} />
      <div className={styles['skeletonRow']} />
    </div>
  )
}
