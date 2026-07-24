import type { ReactNode } from 'react'

import type { KnobPlacement, KnobSide } from '#schema'

import type { DragUndoSession } from './drag-undo-session.js'

export interface NodeOverlayAction {
  id: string
  label: string
  icon?: ReactNode
  disabled: boolean
  run: () => void
}

export interface SpacingKnobBinding {
  key: string
  side: KnobSide
  placement: KnobPlacement
  label: string
  min?: number
  max?: number
  step?: number
  formatLabel: (value: number) => string
  read: () => number
  subscribe: (callback: () => void) => () => void
  write: (value: number) => void
  beginDragSession: () => DragUndoSession
}

export interface NodeOverlayControls {
  actions: NodeOverlayAction[]
  knobs: SpacingKnobBinding[]
  nodeLabel: string | undefined
}
