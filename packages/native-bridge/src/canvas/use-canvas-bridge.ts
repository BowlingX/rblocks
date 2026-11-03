'use client'

import { useCallback, useEffect, useMemo } from 'react'

import type { MessageHandlers } from '#transport'

import { useBridge, useBridgeHandlers, useFrameChannel } from '#bridge'
import { type NativeMessages } from '#protocol'

import type { CanvasValue } from './canvas-context.js'

import { fitView, resetView, revealView } from './camera-views.js'
import { cameraOf } from './camera.js'
import { useCanvas } from './canvas-context.js'
import { applyCamera, moveFrame } from './canvas-store.js'
import { cameraFrame, frameLayouts } from './frame-geometry.js'
import { boundsOf } from './frame-layout.js'
import { nodeScreenRects } from './node-rects.js'
import { useFrameLayoutChanges } from './use-canvas-changes.js'

function worldRects(canvas: CanvasValue) {
  return frameLayouts(canvas).map((layout) => layout.rect)
}

function primaryRect(canvas: CanvasValue) {
  return frameLayouts(canvas).find((layout) => layout.role === 'primary')?.rect
}

/** Answers native's camera and frame messages. */
export function useCameraHandlers() {
  const canvas = useCanvas()
  const { insets } = useBridge().configure
  const handlers = useMemo<MessageHandlers<NativeMessages>>(() => {
    const view = () => cameraFrame(canvas, insets)
    const current = () => canvas.store.getState().transform
    return {
      'camera.set': ({ camera, seq }) => applyCamera(canvas.store, camera, seq),
      'camera.fit': () => {
        const bounds = boundsOf(worldRects(canvas))
        return {
          camera: cameraOf(bounds ? fitView(view(), bounds) : current()),
        }
      },
      'camera.reset': () => {
        const frame = primaryRect(canvas)
        return {
          camera: cameraOf(frame ? resetView(view(), frame) : current()),
        }
      },
      'camera.reveal': ({ nodeId }) => {
        const transform = revealView(view(), nodeScreenRects(canvas, nodeId))
        return { camera: transform && cameraOf(transform) }
      },
      'frames.move': ({ frameId, origin }) =>
        moveFrame(canvas.store, frameId, origin),
    }
  }, [canvas, insets])
  useBridgeHandlers(handlers)
}

/** Reports `frames.layout` whenever a frame moves or resizes. */
export function useFramesLayout() {
  const canvas = useCanvas()
  const { runtime } = useBridge()
  const invalidate = useFrameChannel('frames.layout', () => ({
    frames: frameLayouts(canvas),
  }))
  useEffect(
    () =>
      canvas.store.subscribe((state, previous) => {
        if (state.origins !== previous.origins) invalidate()
      }),
    [canvas.store, invalidate],
  )
  useFrameLayoutChanges(
    useCallback(() => {
      invalidate()
      runtime.flush()
    }, [invalidate, runtime]),
  )
}
