'use client'

import { type ReactNode, createContext, use, useId, useMemo } from 'react'

interface EditorFrames {
  primary: string
  secondary: string
}

const DEFAULT_FRAMES: EditorFrames = { primary: 'page-1', secondary: 'page-2' }

const EditorFramesContext = createContext<EditorFrames | null>(null)

export function EditorFramesProvider({ children }: { children: ReactNode }) {
  const id = useId()
  const frames = useMemo(
    () => ({ primary: `${id}page-1`, secondary: `${id}page-2` }),
    [id],
  )
  return (
    <EditorFramesContext.Provider value={frames}>
      {children}
    </EditorFramesContext.Provider>
  )
}

export function useEditorFrames() {
  return use(EditorFramesContext) ?? DEFAULT_FRAMES
}
