'use client'

import type { PageDocument, SchemaRegistry } from '#cms'

import { Menu } from '#ui/menu'
import { shortcuts } from '#ui/shortcuts'

import { siblingOf } from '../node-keys/node-relations.js'
import { useMoveNode } from '../node-keys/use-move-node.js'

interface NodeMoveItemsProps {
  doc: PageDocument<SchemaRegistry>
  nodeId: string
  onAction?: () => void
}

export function NodeMoveItems({ doc, nodeId, onAction }: NodeMoveItemsProps) {
  const move = useMoveNode(doc)
  const moveBy = (offset: -1 | 1) => () => {
    move(nodeId, offset)
    onAction?.()
  }

  return (
    <>
      <Menu.ShortcutItem
        shortcut={shortcuts.moveNodeUp}
        disabled={!siblingOf(doc, nodeId, -1)}
        onClick={moveBy(-1)}
      />
      <Menu.ShortcutItem
        shortcut={shortcuts.moveNodeDown}
        disabled={!siblingOf(doc, nodeId, 1)}
        onClick={moveBy(1)}
      />
    </>
  )
}
