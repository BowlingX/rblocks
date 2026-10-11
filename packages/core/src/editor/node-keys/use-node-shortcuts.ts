'use client'

import type { PageDocument, SchemaRegistry } from '#cms'

import { shortcuts, useShortcuts } from '#ui/shortcuts'

import { useKeyBindingGate } from '../canvas/use-key-binding-gate.js'
import { useNodeClipboard } from '../clipboard/use-node-clipboard.js'
import { useEditorStore } from '../editor-store-context.js'
import { firstChildOf, parentNodeOf, siblingOf } from './node-relations.js'
import { useMoveNode } from './use-move-node.js'
import {
  type NodeKeyScope,
  useNodeSelection,
  useRemoveNode,
  useSelectNode,
} from './use-node-selection.js'

type Doc = PageDocument<SchemaRegistry>

const hasTextSelection = () => document.getSelection()?.isCollapsed === false

/** Add, Delete, Escape, arrow, move and clipboard keys on the selected node of `doc`. */
export function useNodeShortcuts(doc: Doc, suspended: boolean) {
  const isActive = useKeyBindingGate(suspended)
  const { hasKeyFocus, current } = useNodeSelection(doc, isActive)
  const select = useSelectNode()
  const remove = useRemoveNode(doc)
  const clipboard = useNodeClipboard(doc)
  const move = useMoveNode(doc)
  const openAddComponent = useEditorStore((s) => s.openAddComponent)

  const onSelected = (scope: NodeKeyScope, action: (id: string) => void) => {
    const id = current(scope)
    if (!id) return false
    action(id)
  }
  const moveTo = (target: (doc: Doc, id: string) => string | null) => () =>
    onSelected('canvas', (id) => {
      const destination = target(doc, id)
      if (destination) select(destination)
    })
  const unlessTextSelected = (action: (id: string) => void) => () =>
    !hasTextSelection() && onSelected('outline', action)

  useShortcuts(
    [
      {
        shortcut: shortcuts.addComponent,
        run: () => {
          if (!isActive()) return false
          openAddComponent()
        },
      },
      {
        shortcut: shortcuts.deleteNode,
        run: () => onSelected('outline', remove),
      },
      {
        shortcut: shortcuts.deselect,
        run: () => onSelected('outline', () => select(null)),
      },
      {
        shortcut: shortcuts.selectPrevious,
        run: moveTo((d, id) => siblingOf(d, id, -1)),
      },
      {
        shortcut: shortcuts.selectNext,
        run: moveTo((d, id) => siblingOf(d, id, 1)),
      },
      { shortcut: shortcuts.selectParent, run: moveTo(parentNodeOf) },
      { shortcut: shortcuts.selectChild, run: moveTo(firstChildOf) },
      {
        shortcut: shortcuts.moveNodeUp,
        run: () => onSelected('outline', (id) => move(id, -1)),
      },
      {
        shortcut: shortcuts.moveNodeDown,
        run: () => onSelected('outline', (id) => move(id, 1)),
      },
      { shortcut: shortcuts.copy, run: unlessTextSelected(clipboard.copy) },
      { shortcut: shortcuts.cut, run: unlessTextSelected(clipboard.cut) },
      {
        shortcut: shortcuts.paste,
        run: () => {
          if (!clipboard.hasEntry || !hasKeyFocus('outline')) return false
          clipboard.paste(current('outline'))
        },
      },
    ],
    { enabled: !suspended },
  )
}
