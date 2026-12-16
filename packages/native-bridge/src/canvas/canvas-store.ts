import type { EditorFrame } from '@rblocks/core/viewport'

import { createStore } from 'zustand/vanilla'

import type { FramesMove, Point } from '#protocol'

import { BridgeError } from '#transport'

import { initialOrigins } from './frame-layout.js'
import { clampedToWorld } from './world.js'

export interface CanvasState {
  /** Where each frame starts, in world coordinates. */
  origins: Readonly<Record<string, Point>>
  /** The frames native drags by their layers, each with the generation of its origin. */
  lifted: Readonly<Record<string, number>>
}

export function createCanvasStore(frames: readonly EditorFrame[]) {
  return createStore<CanvasState>()(() => ({
    origins: initialOrigins(frames),
    lifted: {},
  }))
}

export type CanvasStore = ReturnType<typeof createCanvasStore>

/** Moves a frame's origin, kept inside the world; a generation lifts the frame, a move without one puts it down. */
export function moveFrame(
  store: CanvasStore,
  { frameId, origin, generation }: FramesMove,
) {
  const { origins, lifted } = store.getState()
  if (!Object.hasOwn(origins, frameId)) {
    throw new BridgeError({ code: 'not_found', message: `No frame ${frameId}` })
  }
  const { [frameId]: _, ...others } = lifted
  store.setState({
    origins: { ...origins, [frameId]: clampedToWorld(origin) },
    lifted:
      generation === undefined ? others : { ...others, [frameId]: generation },
  })
}
