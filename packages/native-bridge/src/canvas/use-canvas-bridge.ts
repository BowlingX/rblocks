'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import type { Transform } from '@rblocks/core/ui/canvas'

import type { MessageHandlers } from '#transport'

import { useBridge, useBridgeHandlers, useFrameChannel } from '#bridge'
import { type NativeMessages } from '#protocol'

import { fitTarget, fitView, resetView, revealView } from './camera-views.js'
import { cameraOf, screenRectOf, transformOf } from './camera.js'
import { useCanvas } from './canvas-context.js'
import { moveFrame } from './canvas-store.js'
import { cameraFrame, frameLayouts } from './frame-geometry.js'
import { inPrimaryFrame, primaryRect } from './frame-layout.js'
import { createNodeRectCache } from './node-rects.js'
import { useFrameLayoutChanges } from './use-canvas-changes.js'
import { whenChanged } from './when-changed.js'
import { WORLD } from './world.js'

/** Moves the world to a transform, as core's camera transform does. */
export type WorldMove = (transform: Transform, isDragging: boolean) => void

/** Answers native's camera and frame messages; cameras are answered for the web view and camera native names. */
export function useCameraHandlers() {
  const canvas = useCanvas()
  const { insets } = useBridge().configure
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'camera.fit': ({ view }) => {
        const target = fitTarget(frameLayouts(canvas))
        return {
          camera:
            target && cameraOf(fitView(cameraFrame(view, insets), target)),
        }
      },
      'camera.reset': ({ view }) => {
        const frame = primaryRect(frameLayouts(canvas))
        return {
          camera: frame
            ? cameraOf(resetView(cameraFrame(view, insets), frame))
            : null,
        }
      },
      'camera.reveal': ({ nodeId, camera, view }) => {
        const frame = cameraFrame(view, insets, camera)
        const rects = inPrimaryFrame(
          canvas.frames,
          createNodeRectCache(canvas).of(nodeId),
        ).map(({ rect }) => screenRectOf(rect, frame.camera))
        const transform = revealView(frame, rects)
        return { camera: transform && cameraOf(transform) }
      },
      'frames.move': ({ frameId, origin }) =>
        moveFrame(canvas.store, frameId, origin),
    }),
    [canvas, insets],
  )
  useBridgeHandlers(handlers)
}

/** Moves the world to each camera native shows with `camera.show`; returns whether native showed one yet. */
export function useCameraViewport(move: WorldMove) {
  const { store } = useCanvas()
  const [shown, setShown] = useState(false)
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'camera.show': ({ camera }) => {
        move(transformOf(camera), false)
        store.setState({ camera })
        setShown(true)
      },
    }),
    [store, move],
  )
  useBridgeHandlers(handlers)
  return shown
}

/** Reports the camera native showed last with `camera.changed`, at most once per frame. */
export function useCameraReport() {
  const { store } = useCanvas()
  const invalidate = useFrameChannel('camera.changed', () => ({
    camera: store.getState().camera,
  }))
  useEffect(
    () => whenChanged(store, (state) => state.camera, invalidate),
    [store, invalidate],
  )
}

/** Reports `frames.layout` whenever a frame moves or resizes. */
export function useFramesLayout() {
  const canvas = useCanvas()
  const { runtime } = useBridge()
  const invalidate = useFrameChannel('frames.layout', () => ({
    frames: frameLayouts(canvas),
    world: WORLD,
  }))
  useEffect(
    () => whenChanged(canvas.store, (state) => state.origins, invalidate),
    [canvas.store, invalidate],
  )
  useFrameLayoutChanges(
    useCallback(() => {
      invalidate()
      runtime.flush()
    }, [invalidate, runtime]),
  )
}
