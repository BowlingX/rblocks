'use client'

import { memo, useCallback } from 'react'

import { FormattedMessage } from 'react-intl'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { useIsTrashedSymbolRef } from '#cms/symbol-tree'
import { Menu } from '#ui/menu'
import { shortcuts } from '#ui/shortcuts'

import { ClipboardMenuItems } from '../clipboard/clipboard-menu-items.js'
import { useDocumentNavigation } from '../document-navigation.js'
import { duplicateNodeCommand } from '../node-keys/node-commands.js'
import { useRemoveNode } from '../node-keys/use-node-selection.js'
import { useCreateSymbolDialog } from './create-symbol-store.js'
import { NodeInsertSubmenu } from './node-insert-submenu.js'
import { NodeMoveItems } from './node-move-items.js'

interface NodeActionsMenuItemsProps {
  doc: PageDocument<SchemaRegistry>
  nodeId: string
  onAction?: () => void
}

export const NodeActionsMenuItems = memo(function NodeActionsMenuItems({
  doc,
  nodeId,
  onAction,
}: NodeActionsMenuItemsProps) {
  const navigation = useDocumentNavigation()
  const isTrashedSymbolRef = useIsTrashedSymbolRef()

  const nodeType = doc.getNodeType(nodeId)
  const isSlot = nodeType === NODE_TYPE_SLOT
  const isSymbolRef = nodeType === NODE_TYPE_SYMBOL_REF
  const isTrashed = isSymbolRef && isTrashedSymbolRef(doc, nodeId)

  const removeNode = useRemoveNode(doc)
  const handleDelete = useCallback(() => {
    removeNode(nodeId)
    onAction?.()
  }, [removeNode, nodeId, onAction])

  const handleDuplicate = useCallback(() => {
    duplicateNodeCommand(doc, nodeId)
    onAction?.()
  }, [doc, nodeId, onAction])

  const openCreateSymbolDialog = useCreateSymbolDialog((s) => s.openFor)
  const handleCreateSymbol = useCallback(() => {
    openCreateSymbolDialog(nodeId)
    onAction?.()
  }, [openCreateSymbolDialog, nodeId, onAction])

  const handleUnlinkSymbol = useCallback(() => {
    doc.unlinkSymbol(nodeId)
    onAction?.()
  }, [doc, nodeId, onAction])

  const handleEditSymbol = useCallback(() => {
    if (!navigation) return
    const symbolId = doc.getSymbolRefId(nodeId)
    if (symbolId) {
      navigation.pushSymbol(symbolId)
    }
    onAction?.()
  }, [doc, nodeId, navigation, onAction])

  if (isSlot) return null

  return (
    <>
      <ClipboardMenuItems doc={doc} nodeId={nodeId} onAction={onAction} />
      <Menu.Separator />
      <NodeInsertSubmenu doc={doc} nodeId={nodeId} onAction={onAction} />
      <NodeMoveItems doc={doc} nodeId={nodeId} onAction={onAction} />
      <Menu.Separator />
      <Menu.Item onClick={handleDuplicate}>
        <FormattedMessage defaultMessage="Duplicate" />
      </Menu.Item>
      <Menu.ShortcutItem
        shortcut={shortcuts.deleteNode}
        onClick={handleDelete}
      />
      <Menu.Separator />
      {isSymbolRef ? (
        <>
          {navigation && !isTrashed && (
            <Menu.Item onClick={handleEditSymbol}>
              <FormattedMessage defaultMessage="Edit Symbol" />
            </Menu.Item>
          )}
          <Menu.Item
            onClick={handleUnlinkSymbol}
            disabled={isTrashed || !doc.canUnlinkSymbol(nodeId)}
          >
            <FormattedMessage defaultMessage="Unlink Symbol" />
          </Menu.Item>
        </>
      ) : (
        <Menu.Item
          onClick={handleCreateSymbol}
          disabled={!doc.canCreateSymbolFromNode(nodeId)}
        >
          <FormattedMessage defaultMessage="Create Symbol" />
        </Menu.Item>
      )}
    </>
  )
})
