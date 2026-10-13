'use client'

import {
  type ReactNode,
  createContext,
  use,
  useCallback,
  useMemo,
  useSyncExternalStore,
} from 'react'

import type { UndoManager } from 'yjs'

interface UndoContextValue {
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
}

const UndoContext = createContext<UndoContextValue | null>(null)

export function useUndoManager() {
  const ctx = use(UndoContext)
  if (!ctx) {
    throw new Error('useUndoManager must be used within an UndoManagerProvider')
  }
  return ctx
}

const unsubscribeNothing = () => {}

export function UndoManagerProvider({
  undoManager,
  children,
}: {
  /** Without one the undo context is null. */
  undoManager: UndoManager | null
  children: ReactNode
}) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!undoManager) return unsubscribeNothing
      undoManager.on('stack-item-added', onChange)
      undoManager.on('stack-item-popped', onChange)
      undoManager.on('stack-cleared', onChange)
      return () => {
        undoManager.off('stack-item-added', onChange)
        undoManager.off('stack-item-popped', onChange)
        undoManager.off('stack-cleared', onChange)
      }
    },
    [undoManager],
  )
  const canUndo = useSyncExternalStore(
    subscribe,
    () => Boolean(undoManager?.undoStack.length),
    () => false,
  )
  const canRedo = useSyncExternalStore(
    subscribe,
    () => Boolean(undoManager?.redoStack.length),
    () => false,
  )

  const undo = useCallback(() => {
    undoManager?.undo()
  }, [undoManager])

  const redo = useCallback(() => {
    undoManager?.redo()
  }, [undoManager])

  const value = useMemo(
    () => (undoManager ? { undo, redo, canUndo, canRedo } : null),
    [undoManager, undo, redo, canUndo, canRedo],
  )

  return <UndoContext value={value}>{children}</UndoContext>
}
