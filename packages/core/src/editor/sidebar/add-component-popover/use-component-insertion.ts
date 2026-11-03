'use client'

import { useCallback, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import {
  type NodeTarget,
  insertNodeCommand,
  isSelectableNode,
  placementFor,
} from '#cms/document.js'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import { useEditorStore } from '#editor/editor-store-context.jsx'
import { typesInsertableAt } from '#editor/insert/insert-placement.js'
import { useReachableComponentTypes } from '#editor/insert/use-reachable-component-types.js'
import { useSelectNodeAfterUpdate } from '#editor/node-keys/use-node-selection.js'

const SELECTION_ORDER = ['inside', 'after'] as const

function selectableAnchor(
  doc: PageDocument<SchemaRegistry> | null,
  nodeId: string | null,
) {
  return doc && nodeId && isSelectableNode(doc, nodeId) ? nodeId : null
}

/**
 * The components the popover offers and where a click inserts them: at
 * `target` when given (only fitting types are listed), otherwise inside the
 * selected node's first fitting slot, else after it, else at the root.
 */
export function useComponentInsertion(target: NodeTarget | null) {
  const doc = useDocumentNavigation()?.currentDoc ?? null
  const reachable = useReachableComponentTypes()
  const selectedNodeId = useEditorStore((s) =>
    s.addComponent.open ? s.selectedNodeId : null,
  )
  const closeAddComponent = useEditorStore((s) => s.closeAddComponent)
  const select = useSelectNodeAfterUpdate()
  const anchorId = selectableAnchor(doc, selectedNodeId)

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
      select(insertNodeCommand(doc, type, placed))
      closeAddComponent()
    },
    [doc, placement, select, closeAddComponent],
  )

  const isTypeSelectable = useCallback(
    (type: string) => placement(type) != null,
    [placement],
  )

  return { types, onSelectType, isTypeSelectable }
}
