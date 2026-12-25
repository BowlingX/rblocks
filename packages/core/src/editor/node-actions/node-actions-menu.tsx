'use client'

import { memo } from 'react'

import { FormattedMessage } from 'react-intl'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { duplicateNodeCommand, unlinkSymbolCommand } from '#cms/document.js'
import { useIsTrashedSymbolRef } from '#cms/symbol-tree'
import { Menu } from '#ui/menu'
import { shortcuts } from '#ui/shortcuts'

import { ClipboardMenuItems } from '../clipboard/clipboard-menu-items.js'
import { useDocumentNavigation } from '../document-navigation.js'
import { useRemoveNode } from '../node-keys/use-node-selection.js'
import { useCreateSymbolDialog } from './create-symbol-store.js'
import { NodeInsertSubmenu } from './node-insert-submenu.js'
import { NodeMoveItems } from './node-move-items.js'

interface NodeActionsMenuItemsProps {
  doc: PageDocument<SchemaRegistry>
  nodeId: string
  onAction?: () => void
}

const afterAction =
  (onAction: (() => void) | undefined) => (action: () => void) => () => {
    action()
    onAction?.()
  }

function symbolRefActions(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  trashed: boolean,
) {
  return {
    symbolId: trashed ? null : doc.getSymbolRefId(nodeId),
    canUnlink: !trashed && doc.canUnlinkSymbol(nodeId),
  }
}

function NodeSymbolItems({ doc, nodeId, onAction }: NodeActionsMenuItemsProps) {
  const navigation = useDocumentNavigation()
  const isTrashedSymbolRef = useIsTrashedSymbolRef()
  const openCreateSymbolDialog = useCreateSymbolDialog((s) => s.openFor)
  const run = afterAction(onAction)

  if (doc.getNodeType(nodeId) !== NODE_TYPE_SYMBOL_REF) {
    return (
      <Menu.Item
        onClick={run(() => openCreateSymbolDialog(nodeId))}
        disabled={!doc.canCreateSymbolFromNode(nodeId)}
      >
        <FormattedMessage defaultMessage="Create Symbol" />
      </Menu.Item>
    )
  }
  const { symbolId, canUnlink } = symbolRefActions(
    doc,
    nodeId,
    isTrashedSymbolRef(doc, nodeId),
  )
  return (
    <>
      {navigation && symbolId && (
        <Menu.Item onClick={run(() => navigation.pushSymbol(symbolId))}>
          <FormattedMessage defaultMessage="Edit Symbol" />
        </Menu.Item>
      )}
      <Menu.Item
        onClick={run(() => unlinkSymbolCommand(doc, nodeId))}
        disabled={!canUnlink}
      >
        <FormattedMessage defaultMessage="Unlink Symbol" />
      </Menu.Item>
    </>
  )
}

export const NodeActionsMenuItems = memo(function NodeActionsMenuItems({
  doc,
  nodeId,
  onAction,
}: NodeActionsMenuItemsProps) {
  const removeNode = useRemoveNode(doc)
  if (doc.getNodeType(nodeId) === NODE_TYPE_SLOT) return null
  const run = afterAction(onAction)

  return (
    <>
      <ClipboardMenuItems doc={doc} nodeId={nodeId} onAction={onAction} />
      <Menu.Separator />
      <NodeInsertSubmenu doc={doc} nodeId={nodeId} onAction={onAction} />
      <NodeMoveItems doc={doc} nodeId={nodeId} onAction={onAction} />
      <Menu.Separator />
      <Menu.Item onClick={run(() => duplicateNodeCommand(doc, nodeId))}>
        <FormattedMessage defaultMessage="Duplicate" />
      </Menu.Item>
      <Menu.ShortcutItem
        shortcut={shortcuts.deleteNode}
        onClick={run(() => removeNode(nodeId))}
      />
      <Menu.Separator />
      <NodeSymbolItems doc={doc} nodeId={nodeId} onAction={onAction} />
    </>
  )
})
