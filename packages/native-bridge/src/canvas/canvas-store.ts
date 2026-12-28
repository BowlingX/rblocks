import type { FrameSize } from '@rblocks/core/viewport'

import { createStore } from 'zustand/vanilla'

import type { FramesMove, FramesResize, Point } from '#protocol'

import { BridgeError } from '#transport'

import { arrangedOrigins } from './frame-layout.js'
import { clampedToWorld } from './world.js'

interface CanvasState {
  /** The frames `origins` places. */
  frames: readonly FrameSize[]
  /** Where each frame starts, in world coordinates. */
  origins: Readonly<Record<string, Point>>
  /** The frames native drags by their layers, each with the generation of its origin and width. */
  lifted: Readonly<Record<string, number>>
  /** The frames right of each lifted one as its first other width came, which keep their distance to it. */
  followers: Readonly<Record<string, readonly string[]>>
}

export function createCanvasStore(frames: readonly FrameSize[]) {
  return createStore<CanvasState>()(() => ({
    frames,
    origins: arrangedOrigins({}, [], frames),
    lifted: {},
    followers: {},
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
    followers: {},
  })
}

/** The state of a store that has the frame. */
function stateWith(store: CanvasStore, frameId: string) {
  const state = store.getState()
  if (!Object.hasOwn(state.origins, frameId)) {
    throw new BridgeError({ code: 'not_found', message: `No frame ${frameId}` })
  }
  return state
}

/** `values` without the frame's, or with another one. */
function withValue<T>(
  values: Readonly<Record<string, T>>,
  frameId: string,
  value?: T,
) {
  const { [frameId]: _, ...others } = values
  return value === undefined ? others : { ...others, [frameId]: value }
}

/** Moves a frame's origin, kept inside the world; a generation lifts the frame, a move without one puts it down. */
export function moveFrame(
  store: CanvasStore,
  { frameId, origin, generation }: FramesMove,
) {
  const { origins, lifted, followers } = stateWith(store, frameId)
  store.setState({
    origins: { ...origins, [frameId]: clampedToWorld(origin) },
    lifted: withValue(lifted, frameId, generation),
    followers: withValue(followers, frameId),
  })
}

/** The frames that start at the right edge of `frame` or right of it. */
function framesRightOf(
  { frames, origins }: CanvasState,
  { id: frameId, width }: FrameSize,
) {
  const edge = origins[frameId]!.x + width
  return frames
    .filter(({ id }) => id !== frameId && origins[id]!.x >= edge)
    .map(({ id }) => id)
}

/** `origins` with those of `ids` moved by `by` along x. */
function movedOrigins(
  origins: CanvasState['origins'],
  ids: readonly string[],
  by: number,
) {
  const moved = ids.map((id) => {
    const { x, y } = origins[id]!
    return [id, { x: x + by, y }] as const
  })
  return { ...origins, ...Object.fromEntries(moved) }
}

/**
 * Gives a frame a width until `arrangeFrames` replaces the frames, and lifts it or puts it down as `moveFrame` does.
 * While it is lifted the same frames follow its edge, so the width it had puts them back.
 */
export function resizeFrame(
  store: CanvasStore,
  { frameId, width, generation }: FramesResize,
) {
  const state = stateWith(store, frameId)
  const { frames, origins, lifted, followers } = state
  const index = frames.findIndex(({ id }) => id === frameId)
  const before = frames[index]!
  const following = followers[frameId] ?? framesRightOf(state, before)
  store.setState({
    frames: frames.with(index, { ...before, width }),
    origins: movedOrigins(origins, following, width - before.width),
    lifted: withValue(lifted, frameId, generation),
    followers: withValue(
      followers,
      frameId,
      generation === undefined ? undefined : following,
    ),
  })
}
