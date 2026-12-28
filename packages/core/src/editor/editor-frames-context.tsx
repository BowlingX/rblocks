'use client'

import {
  type ReactNode,
  createContext,
  use,
  useId,
  useMemo,
  useState,
} from 'react'

import {
  DEFAULT_FRAMES,
  type EditorFrame,
  editorFrameList,
  type FrameSize,
  withFrameWidth,
} from '#viewport'

import { useStoredFrames } from './frames/stored-frames.js'

interface EditorFrames {
  frames: readonly EditorFrame[]
  /** Whether people can't change them. */
  isFixed: boolean
  /** Shows a frame at a width that isn't stored, or null for the stored one. */
  previewFrame: (size: FrameSize | null) => void
}

const EditorFramesContext = createContext<EditorFrames>({
  frames: editorFrameList(DEFAULT_FRAMES),
  isFixed: true,
  previewFrame: () => {},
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
  const [previewed, previewFrame] = useState<FrameSize | null>(null)
  const isFixed = fixed !== undefined
  const value = useMemo(() => {
    const sizes = previewed
      ? withFrameWidth(stored, previewed.id, previewed.width)
      : stored
    return {
      frames: editorFrameList(fixed ?? sizes, id),
      isFixed,
      previewFrame,
    }
  }, [id, stored, fixed, isFixed, previewed])
  return <EditorFramesContext value={value}>{children}</EditorFramesContext>
}

/** The canvas frames with their viewport and size, in render order. */
export function useEditorFrameList() {
  return use(EditorFramesContext).frames
}

export function useHasFixedFrames() {
  return use(EditorFramesContext).isFixed
}

export function usePreviewFrame() {
  return use(EditorFramesContext).previewFrame
}

export function usePrimaryFrameId() {
  return useEditorFrameList()[0]!.id
}
