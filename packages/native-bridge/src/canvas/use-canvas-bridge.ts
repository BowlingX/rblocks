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

import { fitTarget, fitView, resetView, revealView } from './camera-views.js'
import { cameraOf, cameraStyle, markerStyle, screenRectOf } from './camera.js'
import { useCanvas } from './canvas-context.js'
import { moveFrame } from './canvas-store.js'
import { cameraFrame, frameLayouts } from './frame-geometry.js'
import { inPrimaryFrame, primaryRect } from './frame-layout.js'
import { createNodeRectCache } from './node-rects.js'
import { useFrameLayoutChanges } from './use-canvas-changes.js'
import { whenChanged } from './when-changed.js'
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

/** The elements native's camera moves. */
export interface CameraElements {
  /** Clips the canvas to what the web view shows. */
  rootRef: RefObject<HTMLElement | null>
  /** Takes the camera as a transform. */
  cameraRef: RefObject<HTMLElement | null>
  /** Its layer names the camera the page's layers show. */
  markerRef: RefObject<HTMLElement | null>
}

/**
 * Moves the world to each camera native shows with `camera.show`. The root
 * stays in the view however the document scrolls. The marker's layer carries
 * the generation of the camera the page's layers show.
 */
export function useCameraViewport({
  rootRef,
  cameraRef,
  markerRef,
}: CameraElements) {
  useLayoutEffect(() => {
    const root = rootRef.current
    const camera = cameraRef.current
    const follow = () => {
      root?.style.setProperty('--view-left', `${window.scrollX}px`)
      root?.style.setProperty('--view-top', `${window.scrollY}px`)
    }
    follow()
    window.addEventListener('scroll', follow)
    return () => {
      window.removeEventListener('scroll', follow)
      root?.style.removeProperty('--view-left')
      root?.style.removeProperty('--view-top')
      delete root?.dataset['sharp']
      camera?.style.removeProperty('transform')
    }
  }, [rootRef, cameraRef])
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'camera.show': ({ camera, generation, sharp }) => {
        const root = rootRef.current
        if (root) root.dataset['sharp'] = String(sharp)
        cameraRef.current?.style.setProperty('transform', cameraStyle(camera))
        markerRef.current?.style.setProperty(
          'transform',
          markerStyle(generation),
        )
      },
    }),
    [rootRef, cameraRef, markerRef],
  )
  useBridgeHandlers(handlers)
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
