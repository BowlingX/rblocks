import type { FrameSize } from '@rblocks/core/viewport'

import { createStore } from 'zustand/vanilla'

import type { FramesMove, Point } from '#protocol'

import { BridgeError } from '#transport'

import { arrangedOrigins } from './frame-layout.js'
import { clampedToWorld } from './world.js'

interface CanvasState {
  /** The frames `origins` places. */
  frames: readonly FrameSize[]
  /** Where each frame starts, in world coordinates. */
  origins: Readonly<Record<string, Point>>
  /** The frames native drags by their layers, each with the generation of its origin. */
  lifted: Readonly<Record<string, number>>
}

export function createCanvasStore(frames: readonly FrameSize[]) {
  return createStore<CanvasState>()(() => ({
    frames,
    origins: arrangedOrigins({}, [], frames),
    lifted: {},
  }))
}

export type CanvasStore = ReturnType<typeof createCanvasStore>

/** Places `frames`, which replace the ones placed so far. */
export function arrangeFrames(
  store: CanvasStore,
  frames: readonly FrameSize[],
) {
  const state = store.getState()
  if (state.frames === frames) return
  const origins = arrangedOrigins(state.origins, state.frames, frames)
  store.setState({
    frames,
    origins,
    lifted: Object.fromEntries(
      Object.entries(state.lifted).filter(([id]) => Object.hasOwn(origins, id)),
    ),
  })
}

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
