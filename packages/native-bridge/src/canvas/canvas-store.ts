import type { EditorFrame } from '@rblocks/core/viewport'

import { createStore } from 'zustand/vanilla'

import type { FramesMove, Point } from '#protocol'

import { BridgeError } from '#transport'

import { initialOrigins } from './frame-layout.js'
import { clampedToWorld } from './world.js'

export interface CanvasState {
  /** Where each frame starts, in world coordinates. */
  origins: Readonly<Record<string, Point>>
  /** The frame native drags by its layer and the generation of its origin. */
  lifted: Readonly<{ frameId: string; generation: number }> | null
}

export function createCanvasStore(frames: readonly EditorFrame[]) {
  return createStore<CanvasState>()(() => ({
    origins: initialOrigins(frames),
    lifted: null,
  }))
}

export type CanvasStore = ReturnType<typeof createCanvasStore>

/** Moves a frame's origin, kept inside the world; a generation lifts the frame, a move without one puts it down. */
export function moveFrame(
  store: CanvasStore,
  { frameId, origin, generation }: FramesMove,
) {
  const { origins } = store.getState()
  if (!Object.hasOwn(origins, frameId)) {
    throw new BridgeError({ code: 'not_found', message: `No frame ${frameId}` })
  }
  store.setState({
    origins: { ...origins, [frameId]: clampedToWorld(origin) },
    lifted: generation === undefined ? null : { frameId, generation },
  })
}
