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
} from '#viewport'

import { useStoredFrames } from './frames/stored-frames.js'

interface EditorFramesControl {
  primaryId: string
  /** Whether people can't change the frames. */
  isFixed: boolean
  /** Shows a frame at a width that isn't stored, in the viewport it has, or null for the stored one. */
  previewFrame: (size: FrameSize | null) => void
}

const defaultFrames = editorFrameList(DEFAULT_FRAMES)

const EditorFramesContext = createContext<readonly EditorFrame[]>(defaultFrames)

const EditorFramesControlContext = createContext<EditorFramesControl>({
  primaryId: defaultFrames[0]!.id,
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
  const frames = useMemo(() => {
    const kept = editorFrameList(fixed ?? stored, id)
    const index = kept.findIndex(({ sizeId }) => sizeId === previewed?.id)
    return previewed && index >= 0
      ? kept.with(index, { ...kept[index]!, width: previewed.width })
      : kept
  }, [id, stored, fixed, previewed])
  const primaryId = frames[0]!.id
  const isFixed = fixed !== undefined
  const control = useMemo(
    () => ({ primaryId, isFixed, previewFrame }),
    [primaryId, isFixed],
  )
  return (
    <EditorFramesControlContext value={control}>
      <EditorFramesContext value={frames}>{children}</EditorFramesContext>
    </EditorFramesControlContext>
  )
}

/** The canvas frames with their viewport and size, in render order. */
export function useEditorFrameList() {
  return use(EditorFramesContext)
}

export function useHasFixedFrames() {
  return use(EditorFramesControlContext).isFixed
}

export function usePreviewFrame() {
  return use(EditorFramesControlContext).previewFrame
}

export function usePrimaryFrameId() {
  return use(EditorFramesControlContext).primaryId
}
