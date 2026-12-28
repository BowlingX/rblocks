'use client'

import { type ReactNode, createContext, use, useId, useMemo } from 'react'

import { DEFAULT_FRAMES, type EditorFrame, editorFrameList } from '#viewport'

const EditorFramesContext = createContext<readonly EditorFrame[]>(
  editorFrameList(DEFAULT_FRAMES),
)

export function EditorFramesProvider({ children }: { children: ReactNode }) {
  const id = useId()
  const frames = useMemo(
    () =>
      editorFrameList(
        DEFAULT_FRAMES.map(({ id: frameId, width }) => ({
          id: `${id}${frameId}`,
          width,
        })),
      ),
    [id],
  )
  return <EditorFramesContext value={frames}>{children}</EditorFramesContext>
}

/** The canvas frames with their viewport and size, in render order. */
export function useEditorFrameList() {
  return use(EditorFramesContext)
}

export function usePrimaryFrameId() {
  return useEditorFrameList()[0]!.id
}
