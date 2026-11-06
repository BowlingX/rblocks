import type { EditorFrame } from '@rblocks/core/viewport'

import { createStore } from 'zustand/vanilla'

import type { Camera, Point } from '#protocol'

import { BridgeError } from '#transport'

import { initialOrigins } from './frame-layout.js'
import { clampedToWorld } from './world.js'

export interface CanvasState {
  /** Where each frame starts, in world coordinates. */
  origins: Readonly<Record<string, Point>>
  /** The camera native showed last, which the world follows for a native that announced `camera`. */
  camera: Camera
}

export function createCanvasStore(frames: readonly EditorFrame[]) {
  return createStore<CanvasState>()(() => ({
    origins: initialOrigins(frames),
    camera: { x: 0, y: 0, scale: 1 },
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
