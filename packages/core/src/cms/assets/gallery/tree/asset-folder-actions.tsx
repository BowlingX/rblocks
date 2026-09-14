'use client'

import { useCallback } from 'react'

import { Pencil, Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import { NodeActionsMenu } from '#editor/sidebar/tree-browser/node-actions-menu.jsx'
import { Menu } from '#ui/menu'

import { messages } from './asset-gallery-tree.lang.js'

interface AssetFolderActionsProps {
  nodeId: string
  onRename: (nodeId: string) => void
  onDelete: (nodeId: string) => void
}

export function AssetFolderActions({
  nodeId,
  onRename,
  onDelete,
}: AssetFolderActionsProps) {
  const intl = useIntl()
  const handleRename = useCallback(() => onRename(nodeId), [nodeId, onRename])
  const handleDelete = useCallback(() => onDelete(nodeId), [nodeId, onDelete])
  return (
    <NodeActionsMenu>
      <Menu.Item icon={<Pencil />} onClick={handleRename}>
        {intl.formatMessage(messages.renameFolder)}
      </Menu.Item>
      <Menu.Item icon={<Trash2 />} tone="destructive" onClick={handleDelete}>
        {intl.formatMessage(messages.deleteFolder)}
      </Menu.Item>
    </NodeActionsMenu>
  )
}
