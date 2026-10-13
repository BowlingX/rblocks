'use client'

import { useCallback, useMemo } from 'react'

import type { InsertTarget } from '#editor/store.js'

import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { useEditorStore } from '#editor/editor-store-context.jsx'
import {
  insertComponent,
  placementFor,
  typesInsertableAt,
} from '#editor/insert/insert-placement.js'
import { useReachableComponentTypes } from '#editor/insert/use-reachable-component-types.js'
import { isSelectableNode } from '#editor/node-keys/node-relations.js'
import { useUndoableEdit } from '#editor/node-keys/use-node-selection.js'

const SELECTION_ORDER = ['inside', 'after'] as const

/**
 * The components the popover offers and where a click inserts them: at
 * `target` when given (only fitting types are listed), otherwise inside the
 * selected node's first fitting slot, else after it, else at the root.
 */
export function useComponentInsertion(target: InsertTarget | null) {
  const doc = useDocumentNavigation()?.currentDoc ?? null
  const reachable = useReachableComponentTypes()
  const selectedNodeId = useEditorStore((s) =>
    s.addComponent.open ? s.selectedNodeId : null,
  )
  const closeAddComponent = useEditorStore((s) => s.closeAddComponent)
  const undoable = useUndoableEdit()
  const anchorId =
    doc && selectedNodeId && isSelectableNode(doc, selectedNodeId)
      ? selectedNodeId
      : null

  const types = useMemo(
    () =>
      target && doc
        ? new Set(typesInsertableAt(doc, target, reachable))
        : reachable,
    [reachable, target, doc],
  )

  const placement = useCallback(
    (type: string) => {
      if (!doc) return null
      return target ?? placementFor(doc, type, anchorId, SELECTION_ORDER)
    },
    [doc, target, anchorId],
  )

  const onSelectType = useCallback(
    (type: string) => {
      const placed = placement(type)
      if (!doc || !placed) return
      undoable(doc, () => insertComponent(doc, type, placed))
      closeAddComponent()
    },
    [doc, placement, undoable, closeAddComponent],
  )

  const isTypeSelectable = useCallback(
    (type: string) => placement(type) != null,
    [placement],
  )

  return { types, onSelectType, isTypeSelectable }
}
