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

export function UndoManagerProvider({
  undoManager,
  children,
}: {
  undoManager: UndoManager
  children: ReactNode
}) {
  const subscribe = useCallback(
    (onChange: () => void) => {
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
    () => undoManager.undoStack.length > 0,
    () => false,
  )
  const canRedo = useSyncExternalStore(
    subscribe,
    () => undoManager.redoStack.length > 0,
    () => false,
  )

  const undo = useCallback(() => {
    undoManager.undo()
  }, [undoManager])

  const redo = useCallback(() => {
    undoManager.redo()
  }, [undoManager])

  const value = useMemo(
    () => ({ undo, redo, canUndo, canRedo }),
    [undo, redo, canUndo, canRedo],
  )

  return <UndoContext.Provider value={value}>{children}</UndoContext.Provider>
}
