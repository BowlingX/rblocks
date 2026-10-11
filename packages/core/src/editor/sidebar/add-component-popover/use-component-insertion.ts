'use client'

import { useCallback, useMemo } from 'react'

import type { ComponentRegistry, SchemaRegistry } from '#cms'

import type { InsertTarget } from '../../store.js'

import { useDocumentNavigation } from '../../document-navigation.js'
import { useEditorStore } from '../../editor-store-context.js'
import {
  placementFor,
  typesInsertableAt,
} from '../../insert/insert-placement.js'
import { useInsertComponent } from '../../insert/use-insert-component.js'
import { isSelectableNode } from '../../node-keys/node-relations.js'
import { useReachableComponentTypes } from './use-reachable-component-types.js'

const SELECTION_ORDER = ['inside', 'after'] as const

function filterRegistry<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  keep: (type: string) => boolean,
) {
  const entries = Object.entries(registry).filter(([type]) => keep(type))
  return entries.length === Object.keys(registry).length
    ? registry
    : (Object.fromEntries(entries) as typeof registry)
}

/**
 * The components the popover offers and where a click inserts them: at
 * `target` when given (only fitting types are listed), otherwise inside the
 * selected node's first fitting slot, else after it, else at the root.
 */
export function useComponentInsertion<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
  target: InsertTarget | null,
  onInserted: () => void,
) {
  const doc = useDocumentNavigation()?.currentDoc ?? null
  const reachable = useReachableComponentTypes()
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const insert = useInsertComponent()

  const visibleRegistry = useMemo(() => {
    const offered =
      target && doc
        ? new Set(typesInsertableAt(doc, target, reachable))
        : reachable
    return offered
      ? filterRegistry(registry, (type) => offered.has(type))
      : registry
  }, [registry, reachable, target, doc])

  const placement = useCallback(
    (type: string) => {
      if (!doc) return null
      if (target) return target
      const nodeId =
        selectedNodeId && isSelectableNode(doc, selectedNodeId)
          ? selectedNodeId
          : null
      return placementFor(doc, type, nodeId, SELECTION_ORDER)
    },
    [doc, target, selectedNodeId],
  )

  const onSelectType = useCallback(
    (type: string) => {
      const placed = placement(type)
      if (!doc || !placed) return
      insert(doc, type, placed)
      onInserted()
    },
    [doc, placement, insert, onInserted],
  )

  const isTypeSelectable = useCallback(
    (type: string) => placement(type) != null,
    [placement],
  )

  return { registry: visibleRegistry, onSelectType, isTypeSelectable }
}
