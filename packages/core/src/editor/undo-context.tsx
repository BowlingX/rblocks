'use client'

import {
  type ReactNode,
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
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
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)

  useEffect(() => {
    const update = () => {
      setCanUndo(undoManager.undoStack.length > 0)
      setCanRedo(undoManager.redoStack.length > 0)
    }

    undoManager.on('stack-item-added', update)
    undoManager.on('stack-item-popped', update)
    undoManager.on('stack-cleared', update)

    update()

    return () => {
      undoManager.off('stack-item-added', update)
      undoManager.off('stack-item-popped', update)
      undoManager.off('stack-cleared', update)
    }
  }, [undoManager])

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
