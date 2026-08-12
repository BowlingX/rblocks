'use client'

import { type ReactNode, createContext, use, useEffect, useState } from 'react'

import { useStore } from 'zustand'

import type {
  EditorCanvasStore,
  EditorCanvasStoreBundle,
} from './editor-canvas-store.js'

import { EditorInstanceProvider } from '../editor-instance-context.js'
import { createEditorCanvasStore } from './editor-canvas-store.js'

const EditorCanvasContext = createContext<EditorCanvasStoreBundle | null>(null)

let activeBundle: EditorCanvasStoreBundle | null = null

export function getActiveEditorCanvasStore() {
  return activeBundle
}

export function useEditorCanvasContext() {
  const ctx = use(EditorCanvasContext)
  if (!ctx) {
    throw new Error(
      'useEditorCanvasStore must be used within an EditorCanvasProvider',
    )
  }
  return ctx
}

export function useEditorCanvasStore<T>(
  selector: (state: EditorCanvasStore) => T,
) {
  const { store } = useEditorCanvasContext()
  return useStore(store, selector)
}

export function EditorCanvasProvider({ children }: { children: ReactNode }) {
  const [bundle] = useState(createEditorCanvasStore)

  useEffect(() => {
    activeBundle = bundle
    return () => {
      if (activeBundle === bundle) activeBundle = null
    }
  }, [bundle])

  return (
    <EditorCanvasContext.Provider value={bundle}>
      <EditorInstanceProvider>{children}</EditorInstanceProvider>
    </EditorCanvasContext.Provider>
  )
}
