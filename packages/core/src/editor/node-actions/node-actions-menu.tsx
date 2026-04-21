'use client'

import { memo, useCallback } from 'react'

import {
  NODE_TYPE_SLOT,
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { Menu } from '#ui/menu'

import { useDocumentNavigation } from '../document-navigation.js'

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

  const nodeType = doc.getNodeType(nodeId)
  const isSlot = nodeType === NODE_TYPE_SLOT
  const isSymbolRef = nodeType === NODE_TYPE_SYMBOL_REF

  const handleDelete = useCallback(() => {
    doc.deleteNode(nodeId)
    onAction?.()
  }, [doc, nodeId, onAction])

  const handleDuplicate = useCallback(() => {
    doc.duplicateNode(nodeId)
    onAction?.()
  }, [doc, nodeId, onAction])

  const handleCreateSymbol = useCallback(() => {
    doc.createSymbolFromNode(nodeId)
    onAction?.()
  }, [doc, nodeId, onAction])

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
      <Menu.Item onClick={handleDuplicate}>Duplicate</Menu.Item>
      <Menu.Item onClick={handleDelete}>Delete</Menu.Item>
      <Menu.Separator />
      {isSymbolRef ? (
        <>
          {navigation && (
            <Menu.Item onClick={handleEditSymbol}>Edit Symbol</Menu.Item>
          )}
          <Menu.Item onClick={handleUnlinkSymbol}>Unlink Symbol</Menu.Item>
        </>
      ) : (
        <Menu.Item onClick={handleCreateSymbol}>Create Symbol</Menu.Item>
      )}
    </>
  )
})
