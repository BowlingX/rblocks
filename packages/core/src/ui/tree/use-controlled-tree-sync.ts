import { useEffect, useRef } from 'react'

import type { TreeStoreApi } from './tree-store.js'

import { setsEqual } from './set-equals.js'

interface UseControlledTreeSyncOptions {
  store: TreeStoreApi
  controlledSelectedId?: string | null
  controlledHoveredId?: string | null
  controlledExpandedIds?: Set<string>
  controlledEditingId?: string | null
  editingId: string | null
  expandedIds: Set<string>
  setSelectedId: (id: string | null) => void
  setHoveredId: (id: string | null) => void
  setExpanded: (ids: string[]) => void
  setEditingId: (id: string | null) => void
  onEditingIdChange?: (nodeId: string | null) => void
  onExpandedChange?: (expandedIds: Set<string>) => void
}

/**
 * Mirror controlled props into the tree store and report store-initiated
 * editing/expanded changes back to the parent. The notify effects read the
 * live store value (not the render snapshot): the apply effects run first in
 * the same commit, so a store value that merely echoes the controlled prop is
 * recognized and never reported back — a stale snapshot would chase the prop
 * one commit behind and oscillate forever.
 */
export function useControlledTreeSync({
  store,
  controlledSelectedId,
  controlledHoveredId,
  controlledExpandedIds,
  controlledEditingId,
  editingId,
  expandedIds,
  setSelectedId,
  setHoveredId,
  setExpanded,
  setEditingId,
  onEditingIdChange,
  onExpandedChange,
}: UseControlledTreeSyncOptions) {
  useEffect(() => {
    if (controlledSelectedId !== undefined) {
      setSelectedId(controlledSelectedId)
    }
  }, [controlledSelectedId, setSelectedId])

  useEffect(() => {
    if (controlledHoveredId !== undefined) {
      setHoveredId(controlledHoveredId)
    }
  }, [controlledHoveredId, setHoveredId])

  useEffect(() => {
    if (controlledExpandedIds !== undefined) {
      setExpanded(Array.from(controlledExpandedIds))
    }
  }, [controlledExpandedIds, setExpanded])

  useEffect(() => {
    if (controlledEditingId !== undefined) {
      setEditingId(controlledEditingId)
    }
  }, [controlledEditingId, setEditingId])

  const previousEditingIdRef = useRef(editingId)
  useEffect(() => {
    if (!onEditingIdChange) return
    const current = store.getState().editingId
    const previous = previousEditingIdRef.current
    previousEditingIdRef.current = current
    if (previous === current) return
    if (controlledEditingId !== undefined && current === controlledEditingId) {
      return
    }
    onEditingIdChange(current)
  }, [editingId, onEditingIdChange, controlledEditingId, store])

  const previousExpandedIdsRef = useRef(expandedIds)
  useEffect(() => {
    if (!onExpandedChange) return
    const current = store.getState().expandedIds
    const previous = previousExpandedIdsRef.current
    previousExpandedIdsRef.current = current
    if (previous === current) return
    if (
      controlledExpandedIds !== undefined &&
      setsEqual(current, controlledExpandedIds)
    ) {
      return
    }
    onExpandedChange(current)
  }, [expandedIds, onExpandedChange, controlledExpandedIds, store])
}
