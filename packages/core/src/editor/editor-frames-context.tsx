'use client'

import { type ReactNode, createContext, use, useId, useMemo } from 'react'

import {
  type ViewportFrame,
  type ViewportPresetId,
  viewportFrame,
} from '#ui/viewport-presets/viewport-sizes.js'

interface EditorFrames {
  primary: string
  secondary: string
}

export type FrameRole = keyof EditorFrames

const FRAME_VIEWPORTS: Record<FrameRole, ViewportPresetId> = {
  primary: 'desktop',
  secondary: 'mobile',
}

export interface EditorFrame extends ViewportFrame {
  role: FrameRole
  id: string
}

const DEFAULT_FRAMES: EditorFrames = { primary: 'page-1', secondary: 'page-2' }

function toFrameList(frames: EditorFrames): EditorFrame[] {
  return (['primary', 'secondary'] as const).map((role) =>
    Object.assign(viewportFrame(FRAME_VIEWPORTS[role]), {
      role,
      id: frames[role],
    }),
  )
}

const EditorFramesContext = createContext<EditorFrames | null>(null)

export function EditorFramesProvider({ children }: { children: ReactNode }) {
  const id = useId()
  const frames = useMemo(
    () => ({ primary: `${id}page-1`, secondary: `${id}page-2` }),
    [id],
  )
  return <EditorFramesContext value={frames}>{children}</EditorFramesContext>
}

export function useEditorFrames() {
  return use(EditorFramesContext) ?? DEFAULT_FRAMES
}

/** The canvas frames with their viewport preset and width, in render order. */
export function useEditorFrameList(): EditorFrame[] {
  const frames = useEditorFrames()
  return useMemo(() => toFrameList(frames), [frames])
}
