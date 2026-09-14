'use client'

import { type ReactNode, createContext, use, useEffect, useId } from 'react'

import { EditorFramesProvider } from './editor-frames-context.js'
import { registerInstance } from './editor-instance-registry.js'
import { EditorStoreProvider } from './editor-store-context.js'
import { RichTextEditingProvider } from './richtext/richtext-store-context.js'

const EditorInstanceContext = createContext<string | null>(null)

export function EditorInstanceProvider({ children }: { children: ReactNode }) {
  const parent = use(EditorInstanceContext)
  const id = useId()
  const instanceId = parent ?? id

  useEffect(() => {
    if (parent) return
    return registerInstance(instanceId)
  }, [parent, instanceId])

  return (
    <EditorInstanceContext.Provider value={instanceId}>
      <EditorStoreProvider>
        <RichTextEditingProvider>
          <EditorFramesProvider>{children}</EditorFramesProvider>
        </RichTextEditingProvider>
      </EditorStoreProvider>
    </EditorInstanceContext.Provider>
  )
}

export function useEditorInstanceId() {
  return use(EditorInstanceContext)
}
