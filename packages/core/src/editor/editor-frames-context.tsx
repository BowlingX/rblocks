'use client'

import { type ReactNode, createContext, use, useId, useMemo } from 'react'

import {
  DEFAULT_FRAMES,
  type EditorFrame,
  editorFrameList,
  type FrameSize,
} from '#viewport'

import { useStoredFrames } from './frames/stored-frames.js'

interface EditorFrames {
  frames: readonly EditorFrame[]
  /** Whether people can't change them. */
  isFixed: boolean
}

const EditorFramesContext = createContext<EditorFrames>({
  frames: editorFrameList(DEFAULT_FRAMES),
  isFixed: true,
})

export interface EditorFramesProviderProps {
  /** Frames people can't change, in place of the ones they keep in this browser. */
  fixed?: readonly FrameSize[]
  children: ReactNode
}

export function EditorFramesProvider({
  fixed,
  children,
}: EditorFramesProviderProps) {
  const id = useId()
  const stored = useStoredFrames()
  const sizes = fixed ?? stored
  const isFixed = fixed !== undefined
  const value = useMemo(
    () => ({ frames: editorFrameList(sizes, id), isFixed }),
    [id, sizes, isFixed],
  )
  return <EditorFramesContext value={value}>{children}</EditorFramesContext>
}

/** The canvas frames with their viewport and size, in render order. */
export function useEditorFrameList() {
  return use(EditorFramesContext).frames
}

export function useHasFixedFrames() {
  return use(EditorFramesContext).isFixed
}

export function usePrimaryFrameId() {
  return useEditorFrameList()[0]!.id
}
