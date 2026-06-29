'use client'

import { FormattedMessage } from 'react-intl'

import { Menu } from '#ui/menu'

import { NodeActionsMenu } from './node-actions-menu.js'

interface ActionNode {
  nodeType: string
  documentId: string | null
}

interface TreeNodeActionsProps {
  nodeId: string
  node?: ActionNode | null
  onDelete: (nodeId: string) => void
  /** When provided, leaf nodes (with a documentId) show a "History…" action. */
  onHistory?: (nodeId: string) => void
}

export function TreeNodeActions({
  nodeId,
  node,
  onDelete,
  onHistory,
}: TreeNodeActionsProps) {
  const showHistory = Boolean(
    onHistory && node && node.nodeType !== 'folder' && node.documentId,
  )
  return (
    <NodeActionsMenu>
      {showHistory && (
        // oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop
        <Menu.Item onClick={() => onHistory?.(nodeId)}>
          <FormattedMessage defaultMessage="History…" />
        </Menu.Item>
      )}
      {/* oxlint-disable-next-line react-perf/jsx-no-new-function-as-prop */}
      <Menu.Item onClick={() => onDelete(nodeId)}>
        <FormattedMessage defaultMessage="Delete" />
      </Menu.Item>
    </NodeActionsMenu>
  )
}
