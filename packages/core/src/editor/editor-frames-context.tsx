'use client'

import { type ReactNode, createContext, use, useId, useMemo } from 'react'

import {
  DEFAULT_FRAMES,
  type EditorFrame,
  type EditorFrames,
  editorFrameList,
} from '#viewport'

const EditorFramesContext = createContext<EditorFrames | null>(null)

export function EditorFramesProvider({ children }: { children: ReactNode }) {
  const id = useId()
  const frames = useMemo(
    () => ({
      primary: `${id}${DEFAULT_FRAMES.primary}`,
      secondary: `${id}${DEFAULT_FRAMES.secondary}`,
    }),
    [id],
  )
  return <EditorFramesContext value={frames}>{children}</EditorFramesContext>
}

export function useEditorFrames() {
  return use(EditorFramesContext) ?? DEFAULT_FRAMES
}

/** The canvas frames with their viewport preset and size, in render order. */
export function useEditorFrameList(): EditorFrame[] {
  const frames = useEditorFrames()
  return useMemo(() => editorFrameList(frames), [frames])
}
