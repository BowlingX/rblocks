import type { Transform } from '@rblocks/core/ui/canvas'
import type { EditorFrame } from '@rblocks/core/viewport'

import { createStore } from 'zustand/vanilla'

import type { Camera, Point } from '#protocol'

import { BridgeError } from '#transport'

import { transformOf } from './camera.js'
import { initialOrigins } from './frame-layout.js'

export interface CanvasState {
  /** Native's camera, in web view coordinates. */
  camera: Camera
  /** Web view points per CSS pixel: the viewport scale the page renders at. */
  pageScale: number
  /** The seq of the last `camera.set` applied; null before the first. */
  cameraSeq: number | null
  /** Where each frame starts, in world coordinates. */
  origins: Readonly<Record<string, Point>>
}

export function createCanvasStore(frames: readonly EditorFrame[]) {
  return createStore<CanvasState>()(() => ({
    camera: { x: 0, y: 0, scale: 1 },
    pageScale: 1,
    cameraSeq: null,
    origins: initialOrigins(frames),
  }))
}

export type CanvasStore = ReturnType<typeof createCanvasStore>

/** Applies native's camera unless a later one is applied already. */
export function applyCamera(store: CanvasStore, camera: Camera, seq: number) {
  const { cameraSeq } = store.getState()
  if (cameraSeq !== null && seq < cameraSeq) return
  store.setState({ camera, cameraSeq: seq })
}

/** The CSS transform of the world: the camera on a page at its scale. */
export function worldTransform({
  camera,
  pageScale,
}: Pick<CanvasState, 'camera' | 'pageScale'>): Transform {
  return transformOf(camera, pageScale)
}

/** Whether the world's CSS transform changed between two states. */
export function worldMoved(state: CanvasState, previous: CanvasState) {
  return (
    state.camera !== previous.camera || state.pageScale !== previous.pageScale
  )
}

export function moveFrame(store: CanvasStore, frameId: string, origin: Point) {
  const { origins } = store.getState()
  if (!Object.hasOwn(origins, frameId)) {
    throw new BridgeError({ code: 'not_found', message: `No frame ${frameId}` })
  }
  store.setState({ origins: { ...origins, [frameId]: origin } })
}
