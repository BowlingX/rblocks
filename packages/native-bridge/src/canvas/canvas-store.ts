import type { EditorFrame } from '@rblocks/core/viewport'

import { createStore } from 'zustand/vanilla'

import type { Point } from '#protocol'

import { BridgeError } from '#transport'

import { initialOrigins } from './frame-layout.js'
import { clampedToWorld } from './world.js'

export interface CanvasState {
  /** Where each frame starts, in world coordinates. */
  origins: Readonly<Record<string, Point>>
}

export function createCanvasStore(frames: readonly EditorFrame[]) {
  return createStore<CanvasState>()(() => ({
    origins: initialOrigins(frames),
  }))
}

export type CanvasStore = ReturnType<typeof createCanvasStore>

/** Moves a frame's origin, kept inside the world. */
export function moveFrame(store: CanvasStore, frameId: string, origin: Point) {
  const { origins } = store.getState()
  if (!Object.hasOwn(origins, frameId)) {
    throw new BridgeError({ code: 'not_found', message: `No frame ${frameId}` })
  }
  store.setState({ origins: { ...origins, [frameId]: clampedToWorld(origin) } })
}
