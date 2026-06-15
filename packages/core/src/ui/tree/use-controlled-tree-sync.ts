import { useEffect } from 'react'

interface UseControlledTreeSyncOptions {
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
 * Mirror controlled props into the tree store and notify parents of
 * uncontrolled editing/expanded changes.
 */
export function useControlledTreeSync({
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

  useEffect(() => {
    if (onEditingIdChange && controlledEditingId === undefined) {
      onEditingIdChange(editingId)
    }
  }, [editingId, onEditingIdChange, controlledEditingId])

  useEffect(() => {
    if (onExpandedChange && !controlledExpandedIds) {
      onExpandedChange(expandedIds)
    }
  }, [expandedIds, onExpandedChange, controlledExpandedIds])
}
