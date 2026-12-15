'use client'

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react'

import type { MessageHandlers } from '#transport'

import { useBridge, useBridgeHandlers, useFrameChannel } from '#bridge'
import { type NativeMessages } from '#protocol'

import { fitTarget, fitView, resetView, revealView } from './camera-views.js'
import {
  type CameraPaint,
  cameraOf,
  cameraStyle,
  hasPageScale,
  markerStyle,
  screenRectOf,
  transformOf,
} from './camera.js'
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

const UNMOVED: CameraPaint = {
  transform: { x: 0, y: 0, scale: 1 },
  generation: 0,
  pageScale: 1,
}

/** What the web view shows of the page, which the root spans. */
const VIEW_PROPERTIES = {
  '--view-left': 'pageLeft',
  '--view-top': 'pageTop',
  '--view-width': 'width',
  '--view-height': 'height',
} as const

/**
 * Moves the world to each camera native shows with `camera.show`. A camera
 * waits for the web view's page scale to be the one it came with, so both
 * reach the layers in one paint. The page scale magnifies the page once
 * more, so the camera is divided by it and the root spans what still shows.
 * The marker's layer carries the generation of the camera the layers show
 * and the page scale it was divided by.
 */
export function useCameraViewport({
  rootRef,
  cameraRef,
  markerRef,
}: CameraElements) {
  const shownRef = useRef(UNMOVED)
  const stagedRef = useRef<CameraPaint | null>(null)
  const apply = useCallback(() => {
    const view = window.visualViewport
    const scale = view?.scale ?? 1
    const staged = stagedRef.current
    if (staged && hasPageScale(scale, staged.pageScale)) {
      shownRef.current = staged
      stagedRef.current = null
    }
    const shown = shownRef.current
    const root = rootRef.current
    if (root && view) {
      for (const [property, key] of Object.entries(VIEW_PROPERTIES)) {
        root.style.setProperty(property, `${view[key]}px`)
      }
    }
    cameraRef.current?.style.setProperty(
      'transform',
      cameraStyle(shown.transform, scale),
    )
    markerRef.current?.style.setProperty(
      'transform',
      markerStyle(shown.generation, scale),
    )
  }, [rootRef, cameraRef, markerRef])
  useLayoutEffect(() => {
    apply()
    const view = window.visualViewport
    const root = rootRef.current
    const camera = cameraRef.current
    view?.addEventListener('resize', apply)
    view?.addEventListener('scroll', apply)
    // The visual viewport reports a scroll of its own offset only; the
    // document's scrolling moves what shows as well.
    window.addEventListener('scroll', apply)
    return () => {
      view?.removeEventListener('resize', apply)
      view?.removeEventListener('scroll', apply)
      window.removeEventListener('scroll', apply)
      for (const property of Object.keys(VIEW_PROPERTIES)) {
        root?.style.removeProperty(property)
      }
      camera?.style.removeProperty('transform')
    }
  }, [apply, rootRef, cameraRef])
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'camera.show': ({ camera, generation, pageScale }) => {
        stagedRef.current = {
          transform: transformOf(camera),
          generation,
          pageScale,
        }
        apply()
      },
    }),
    [apply],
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
