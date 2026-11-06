'use client'

import {
  type CSSProperties,
  memo,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import { CanvasFrame, type RegisteredIframe } from '@rblocks/core/frame'
import { useCameraTransform } from '@rblocks/core/ui/canvas'
import {
  DEFAULT_FRAMES,
  type EditorFrame,
  editorFrameList,
} from '@rblocks/core/viewport'
import { useStore } from 'zustand'

import { useNativeCapability } from '#bridge'

import { transformOf } from './camera.js'
import { CanvasContext, type CanvasValue, useCanvas } from './canvas-context.js'
import { createCanvasStore } from './canvas-store.js'
import { useCanvasViewport } from './canvas-viewport.js'
import styles from './canvas.module.css'
import {
  useCameraHandlers,
  useCameraReport,
  useCameraViewport,
  useFramesLayout,
  type WorldMove,
} from './use-canvas-bridge.js'
import { WORLD } from './world.js'

const FRAMES = editorFrameList(DEFAULT_FRAMES)

const WORLD_STYLE: CSSProperties = { width: WORLD.width, height: WORLD.height }

const ORIGIN_STYLE: CSSProperties = { left: -WORLD.x, top: -WORLD.y }

export interface NativeCanvasProps {
  /** Rendered in every frame, e.g. the page. */
  content: ReactNode
  /** Names the document shown; a new key hides the frames until their layout settles. */
  docKey: string
  /** Rendered beside the canvas with access to it, e.g. the reporters of the surface. */
  children?: ReactNode
  /** Rendered over the frames in world coordinates, e.g. the mask around a field edited in place. */
  overlay?: ReactNode
  /** The frame that takes pointer events, e.g. for editing inside it. */
  interactiveFrameId?: string | null
}

function useRegistry<T>() {
  const [entries] = useState(() => new Map<string, T>())
  const add = useCallback(
    (id: string, value: T) => {
      entries.set(id, value)
      return () => {
        if (entries.get(id) === value) entries.delete(id)
      }
    },
    [entries],
  )
  return [entries, add] as const
}

function useFrameRegistry() {
  const [iframes, add] = useRegistry<RegisteredIframe>()
  const register = useCallback(
    (frame: RegisteredIframe) => add(frame.id, frame),
    [add],
  )
  return { iframes, register }
}

interface PlacedFrameProps {
  frame: EditorFrame
  docKey: string
  content: ReactNode
  interactive: boolean
}

const PlacedFrame = memo(function PlacedFrame({
  frame,
  docKey,
  content,
  interactive,
}: PlacedFrameProps) {
  const { store, register, place } = useCanvas()
  const origin = useStore(store, (state) => state.origins[frame.id])
  const placementStyle = useMemo<CSSProperties>(
    () => ({ left: origin?.x, top: origin?.y }),
    [origin],
  )
  const placementRef = useCallback(
    (element: HTMLDivElement) => place(frame.id, element),
    [place, frame.id],
  )
  const frameStyle = useMemo<CSSProperties>(
    () => ({ width: frame.width }),
    [frame.width],
  )
  return (
    <div
      ref={placementRef}
      className={styles['placement']}
      style={placementStyle}
      data-frame-id={frame.id}
    >
      <CanvasFrame
        id={frame.id}
        docKey={docKey}
        style={frameStyle}
        viewportHeight={frame.height}
        register={register}
        interactive={interactive}
        inert={false}
      >
        {content}
      </CanvasFrame>
    </div>
  )
})

function CameraReport() {
  useCameraReport()
  return null
}

function CameraViewport({ move }: { move: WorldMove }) {
  return useCameraViewport(move) ? <CameraReport /> : null
}

function ScrollViewport() {
  useCanvasViewport()
  return null
}

function CanvasBridge({ move }: { move: WorldMove | null }) {
  useCameraHandlers()
  useFramesLayout()
  return move ? <CameraViewport move={move} /> : <ScrollViewport />
}

/**
 * The canvas native drives: its frames side by side in a large world, which
 * the web view scrolls and zooms, or which follows native's camera once
 * native announced `camera`. It paints nothing behind the frames, so native's
 * backdrop shows through the web view. The frames leave pointer events to
 * native but stay in the accessibility tree, so assistive technology and UI
 * tests read the canvas. Answers the camera and frame messages and reports
 * `frames.layout`.
 */
export function NativeCanvas({
  content,
  docKey,
  children,
  overlay,
  interactiveFrameId = null,
}: NativeCanvasProps) {
  const [store] = useState(() => createCanvasStore(FRAMES))
  const [placements, place] = useRegistry<HTMLElement>()
  const { iframes, register } = useFrameRegistry()
  const rootRef = useRef<HTMLDivElement>(null)
  const followsCamera = useNativeCapability('camera')
  const { cameraRef, contentRef, onGestureChange } = useCameraTransform({
    initialTransform: transformOf(store.getState().camera),
  })
  const value = useMemo<CanvasValue>(
    () => ({
      frames: FRAMES,
      store,
      surface: { transformedElementRef: contentRef, iframes },
      register,
      placements,
      place,
      rootRef,
    }),
    [store, contentRef, iframes, register, placements, place],
  )
  return (
    <CanvasContext value={value}>
      <div
        ref={rootRef}
        className={styles['root']}
        style={followsCamera ? undefined : WORLD_STYLE}
        data-viewport={followsCamera ? 'camera' : 'scroll'}
        data-testid="native-canvas"
      >
        <div
          ref={cameraRef}
          className={styles['camera']}
          style={followsCamera ? undefined : ORIGIN_STYLE}
        >
          <div ref={contentRef} className={styles['world']}>
            {FRAMES.map((frame) => (
              <PlacedFrame
                key={frame.id}
                frame={frame}
                docKey={docKey}
                content={content}
                interactive={frame.id === interactiveFrameId}
              />
            ))}
            {overlay}
          </div>
        </div>
      </div>
      <CanvasBridge move={followsCamera ? onGestureChange : null} />
      {children}
    </CanvasContext>
  )
}
