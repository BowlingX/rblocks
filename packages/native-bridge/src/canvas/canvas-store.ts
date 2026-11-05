import type { Transform } from '@rblocks/core/ui/canvas'
import type { EditorFrame } from '@rblocks/core/viewport'

import { createStore } from 'zustand/vanilla'

import type { Camera, Point } from '#protocol'

import { BridgeError } from '#transport'

import { cameraOf, transformOf } from './camera.js'
import { initialOrigins } from './frame-layout.js'

export interface CanvasState {
  /** The camera as the CSS transform of the world. */
  transform: Transform
  /** Web view points per CSS pixel: the viewport scale the page renders at. */
  pageScale: number
  /** The seq of the last `camera.set` applied; null before the first. */
  cameraSeq: number | null
  /** Where each frame starts, in world coordinates. */
  origins: Readonly<Record<string, Point>>
}

export function createCanvasStore(frames: readonly EditorFrame[]) {
  return createStore<CanvasState>()(() => ({
    transform: { x: 0, y: 0, scale: 1 },
    pageScale: 1,
    cameraSeq: null,
    origins: initialOrigins(frames),
  }))
}

export type CanvasStore = ReturnType<typeof createCanvasStore>

/** Applies native's camera unless a later one is applied already. */
export function applyCamera(store: CanvasStore, camera: Camera, seq: number) {
  const { cameraSeq, pageScale } = store.getState()
  if (cameraSeq !== null && seq < cameraSeq) return
  store.setState({ transform: transformOf(camera, pageScale), cameraSeq: seq })
}

/** Renders the page at `pageScale`, keeping the camera. */
export function setPageScale(store: CanvasStore, pageScale: number) {
  const { transform, pageScale: current } = store.getState()
  if (pageScale === current) return
  store.setState({
    pageScale,
    transform: transformOf(cameraOf(transform, current), pageScale),
  })
}

export function moveFrame(store: CanvasStore, frameId: string, origin: Point) {
  const { origins } = store.getState()
  if (!Object.hasOwn(origins, frameId)) {
    throw new BridgeError({ code: 'not_found', message: `No frame ${frameId}` })
  }
  store.setState({ origins: { ...origins, [frameId]: origin } })
}
