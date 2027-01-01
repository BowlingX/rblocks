'use client'

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
} from 'react'

import type { MessageHandlers } from '#transport'

import { useBridge, useBridgeHandlers, useFrameChannel } from '#bridge'
import { type NativeMessages } from '#protocol'

import { fitTarget, fitView, revealView } from './camera-views.js'
import { cameraOf, cameraStyle, markerStyle, screenRectOf } from './camera.js'
import { useCanvas } from './canvas-context.js'
import { moveFrame, resizeFrame } from './canvas-store.js'
import { cameraFrame, frameLayouts } from './frame-geometry.js'
import { inPrimaryFrame } from './frame-layout.js'
import { createNodeRectCache } from './node-rects.js'
import { useFrameLayoutChanges, useFrameMoves } from './use-canvas-changes.js'
import { WORLD } from './world.js'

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
      'camera.reveal': ({ nodeId, camera, view }) => {
        const frame = cameraFrame(view, insets, camera)
        const rects = inPrimaryFrame(
          canvas.frames,
          createNodeRectCache(canvas).of(nodeId),
        ).map(({ rect }) => screenRectOf(rect, frame.camera))
        const transform = revealView(frame, rects)
        return { camera: transform && cameraOf(transform) }
      },
      'frames.move': (move) => moveFrame(canvas.store, move),
      'frames.resize': (resize) => resizeFrame(canvas.store, resize),
    }),
    [canvas, insets],
  )
  useBridgeHandlers(handlers)
}

/** The elements native's camera moves. */
export interface CameraElements {
  /** Takes the camera as a transform; `data-layered` gives the frames in it layers of their own. */
  cameraRef: RefObject<HTMLElement | null>
  /** Its layer names the camera the page's layers show. */
  markerRef: RefObject<HTMLElement | null>
}

/** On the page's `<html>`, whose classes every frame mirrors. */
const WITHOUT_BACKDROP_FILTERS = 'rblocks-without-backdrop-filters'

/**
 * Moves the world to each camera native shows with `camera.show`. The marker's
 * layer carries the generation of the camera the page's layers show.
 */
export function useCameraViewport({ cameraRef, markerRef }: CameraElements) {
  useLayoutEffect(() => {
    const camera = cameraRef.current
    return () => {
      camera?.style.removeProperty('transform')
      document.documentElement.classList.remove(WITHOUT_BACKDROP_FILTERS)
    }
  }, [cameraRef])
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'camera.show': ({
        camera,
        generation,
        sharp,
        backdropFilters = true,
      }) => {
        document.documentElement.classList.toggle(
          WITHOUT_BACKDROP_FILTERS,
          !backdropFilters,
        )
        cameraRef.current?.toggleAttribute('data-layered', !sharp)
        cameraRef.current?.style.setProperty('transform', cameraStyle(camera))
        markerRef.current?.style.setProperty(
          'transform',
          markerStyle(generation),
        )
      },
    }),
    [cameraRef, markerRef],
  )
  useBridgeHandlers(handlers)
}

/** Reports `frames.layout` whenever a frame moves, resizes, gets ready, comes or goes. */
export function useFramesLayout() {
  const canvas = useCanvas()
  const { runtime } = useBridge()
  const invalidate = useFrameChannel('frames.layout', () => ({
    frames: frameLayouts(canvas),
    world: WORLD,
  }))
  useEffect(invalidate, [canvas.frames, invalidate])
  useFrameMoves(invalidate)
  useFrameLayoutChanges(
    useCallback(() => {
      invalidate()
      runtime.flush()
    }, [invalidate, runtime]),
  )
}
