'use client'

import { useCallback } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import { Menu } from '#ui/menu'
import { shortcuts } from '#ui/shortcuts'

import { useNodeClipboard } from './use-node-clipboard.js'

interface ClipboardMenuItemsProps {
  doc: PageDocument<SchemaRegistry>
  /** The node the menu acts on; null offers only Paste at the document root. */
  nodeId: string | null
  onAction?: () => void
}

/** Copy, Cut and Paste items for a node menu or the canvas menu. */
export function ClipboardMenuItems({
  doc,
  nodeId,
  onAction,
}: ClipboardMenuItemsProps) {
  const clipboard = useNodeClipboard(doc)

  const handleCopy = useCallback(() => {
    if (nodeId) clipboard.copy(nodeId)
    onAction?.()
  }, [clipboard, nodeId, onAction])
  const handleCut = useCallback(() => {
    if (nodeId) clipboard.cut(nodeId)
    onAction?.()
  }, [clipboard, nodeId, onAction])
  const handlePaste = useCallback(() => {
    clipboard.paste(nodeId)
    onAction?.()
  }, [clipboard, nodeId, onAction])

  return (
    <>
      {nodeId && (
        <>
          <Menu.ShortcutItem shortcut={shortcuts.copy} onClick={handleCopy} />
          <Menu.ShortcutItem shortcut={shortcuts.cut} onClick={handleCut} />
        </>
      )}
      {clipboard.hasEntry && (
        <Menu.ShortcutItem
          shortcut={shortcuts.paste}
          onClick={handlePaste}
          disabled={!clipboard.canPaste(nodeId)}
        />
      )}
    </>
  )
}
