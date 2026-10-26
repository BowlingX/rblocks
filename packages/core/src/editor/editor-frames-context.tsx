'use client'

import { type ReactNode, createContext, use, useId, useMemo } from 'react'

import {
  VIEWPORT_HEIGHTS,
  VIEWPORT_WIDTHS,
  type ViewportPresetId,
} from '#ui/viewport-presets'

interface EditorFrames {
  primary: string
  secondary: string
}

export type FrameRole = keyof EditorFrames

const FRAME_VIEWPORTS: Record<FrameRole, ViewportPresetId> = {
  primary: 'desktop',
  secondary: 'mobile',
}

export interface EditorFrame {
  role: FrameRole
  id: string
  viewport: ViewportPresetId
  width: number
  height: number
}

const DEFAULT_FRAMES: EditorFrames = { primary: 'page-1', secondary: 'page-2' }

function toFrameList(frames: EditorFrames): EditorFrame[] {
  return (['primary', 'secondary'] as const).map((role) => ({
    role,
    id: frames[role],
    viewport: FRAME_VIEWPORTS[role],
    width: VIEWPORT_WIDTHS[FRAME_VIEWPORTS[role]],
    height: VIEWPORT_HEIGHTS[FRAME_VIEWPORTS[role]],
  }))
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
