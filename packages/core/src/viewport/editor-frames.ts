import {
  type ViewportFrame,
  type ViewportPresetId,
  viewportFrame,
} from './viewport-sizes.js'

export type FrameRole = 'primary' | 'secondary'

/** The frame id of each canvas role. */
export type EditorFrames = Readonly<Record<FrameRole, string>>

export interface EditorFrame extends ViewportFrame {
  role: FrameRole
  id: string
}

export const FRAME_ROLES: readonly FrameRole[] = ['primary', 'secondary']

const FRAME_VIEWPORTS: Readonly<Record<FrameRole, ViewportPresetId>> = {
  primary: 'desktop',
  secondary: 'mobile',
}

export const DEFAULT_FRAMES: EditorFrames = {
  primary: 'page-1',
  secondary: 'page-2',
}

function editorFrame(role: FrameRole, id: string): EditorFrame {
  return { ...viewportFrame(FRAME_VIEWPORTS[role]), role, id }
}

/** The canvas frames with their viewport preset and size, in render order. */
export function editorFrameList(ids: EditorFrames): EditorFrame[] {
  return FRAME_ROLES.map((role) => editorFrame(role, ids[role]))
}
