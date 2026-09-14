'use client'

import { type ReactNode, createContext, use, useEffect, useState } from 'react'

import { useStore } from 'zustand'

import type {
  EditorCanvasStore,
  EditorCanvasStoreBundle,
} from './editor-canvas-store.js'

import { EditorInstanceProvider } from '../editor-instance-context.js'
import { registerActiveEditorCanvasStore } from './active-editor-canvas-store.js'
import { createEditorCanvasStore } from './editor-canvas-store.js'

const EditorCanvasContext = createContext<EditorCanvasStoreBundle | null>(null)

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

  useEffect(() => registerActiveEditorCanvasStore(bundle), [bundle])

  return (
    <EditorCanvasContext.Provider value={bundle}>
      <EditorInstanceProvider>{children}</EditorInstanceProvider>
    </EditorCanvasContext.Provider>
  )
}
