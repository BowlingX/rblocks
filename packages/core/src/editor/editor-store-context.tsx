'use client'

import { type ReactNode, createContext, use, useEffect, useState } from 'react'

import { useStore } from 'zustand'

import {
  createEditorStore,
  type EditorStore,
  type EditorStoreApi,
} from './store.js'

const EditorStoreContext = createContext<EditorStoreApi | null>(null)

let activeStore: EditorStoreApi | null = null
let fallbackStore: EditorStoreApi | null = null

function getFallbackStore() {
  return (fallbackStore ??= createEditorStore())
}

/**
 * Store of the most recently mounted editor, for code that runs outside the
 * React tree (story play functions, scenario playback). Falls back to a
 * shared inert store when no editor is mounted.
 */
export function getActiveEditorStore() {
  return activeStore ?? getFallbackStore()
}

/**
 * Provides a per-editor instance of the editor store. Reuses an existing
 * store when nested inside another provider.
 */
export function EditorStoreProvider({ children }: { children: ReactNode }) {
  const parent = use(EditorStoreContext)
  const [store] = useState(() => parent ?? createEditorStore())

  useEffect(() => {
    if (parent) return
    activeStore = store
    return () => {
      if (activeStore === store) activeStore = null
    }
  }, [parent, store])

  return (
    <EditorStoreContext.Provider value={store}>
      {children}
    </EditorStoreContext.Provider>
  )
}

export function useEditorStoreApi() {
  return use(EditorStoreContext) ?? getFallbackStore()
}

export function useEditorStore<T>(selector: (state: EditorStore) => T) {
  return useStore(useEditorStoreApi(), selector)
}
