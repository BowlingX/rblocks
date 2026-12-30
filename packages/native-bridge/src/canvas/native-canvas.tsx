'use client'

import {
  type CSSProperties,
  memo,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { CanvasFrame, type RegisteredIframe } from '@rblocks/core/frame'
import { type EditorFrame, editorFrameList } from '@rblocks/core/viewport'
import { useStore } from 'zustand'

import {
  useBridge,
  useNativeCapability,
  useSiteDirection,
  usePageViewport,
} from '#bridge'

import { markerStyle } from './camera.js'
import { CanvasContext, type CanvasValue, useCanvas } from './canvas-context.js'
import { arrangeFrames, createCanvasStore } from './canvas-store.js'
import styles from './canvas.module.css'
import {
  type CameraElements,
  useCameraHandlers,
  useCameraViewport,
  useFramesLayout,
} from './use-canvas-bridge.js'
import { WORLD } from './world.js'

/** WebKit's clamp for viewport scales; native ignores the tag's limits for pinches. */
const ZOOM_RANGE = { min: 0.1, max: 10 } as const

interface ViewportStyle {
  name: 'camera' | 'scroll'
  root?: CSSProperties
  camera?: CSSProperties
}

/** The web view scrolls a root as large as the world; a camera's root stays in view. */
const VIEWPORTS: Record<ViewportStyle['name'], ViewportStyle> = {
  camera: { name: 'camera' },
  scroll: {
    name: 'scroll',
    root: { width: WORLD.width, height: WORLD.height },
    camera: { left: -WORLD.x, top: -WORLD.y },
  },
}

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

function LiftMarker({ generation }: { generation: number }) {
  const style = useMemo<CSSProperties>(
    () => ({ transform: markerStyle(generation) }),
    [generation],
  )
  return (
    <div
      className={styles['lift']}
      style={style}
      data-testid="native-canvas-lift"
    />
  )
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
  const { store, register, placements, place } = useCanvas()
  const direction = useSiteDirection()
  const [startsCanvas] = useState(() => placements.size === 0)
  const origin = useStore(store, (state) => state.origins[frame.id])
  const generation = useStore(store, (state) => state.lifted[frame.id])
  const width = useStore(
    store,
    (state) => state.frames.find(({ id }) => id === frame.id)?.width,
  )
  const placementStyle = useMemo<CSSProperties>(
    () => ({ left: origin?.x, top: origin?.y }),
    [origin],
  )
  const placementRef = useCallback(
    (element: HTMLDivElement) => place(frame.id, element),
    [place, frame.id],
  )
  const frameStyle = useMemo<CSSProperties>(
    () => ({ width, transition: startsCanvas ? 'none' : undefined }),
    [width, startsCanvas],
  )
  return (
    <div
      ref={placementRef}
      className={styles['placement']}
      style={placementStyle}
      data-frame-id={frame.id}
      data-lifted={generation !== undefined || undefined}
    >
      {generation !== undefined && <LiftMarker generation={generation} />}
      <CanvasFrame
        id={frame.id}
        docKey={docKey}
        dir={direction}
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

function CameraViewport(elements: CameraElements) {
  useCameraViewport(elements)
  return null
}

function ScrollViewport() {
  usePageViewport(ZOOM_RANGE)
  return null
}

function CanvasBridge({ camera }: { camera: CameraElements | null }) {
  useCameraHandlers()
  useFramesLayout()
  return camera ? <CameraViewport {...camera} /> : <ScrollViewport />
}

/** The frames native configured, with their viewport and size. */
function useConfiguredFrames() {
  const { frames } = useBridge().configure
  return useMemo(
    () =>
      editorFrameList(
        frames.map(({ frameId, width }) => ({ id: frameId, width })),
      ),
    [frames],
  )
}

function useNativeCanvas() {
  const frames = useConfiguredFrames()
  const [store] = useState(() => createCanvasStore(frames))
  useLayoutEffect(() => arrangeFrames(store, frames), [store, frames])
  const [placements, place] = useRegistry<HTMLElement>()
  const { iframes, register } = useFrameRegistry()
  const rootRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const value = useMemo<CanvasValue>(
    () => ({
      frames,
      store,
      surface: { transformedElementRef: contentRef, iframes },
      register,
      placements,
      place,
      rootRef,
    }),
    [frames, store, iframes, register, placements, place],
  )
  return { value, rootRef, contentRef }
}

/**
 * The canvas native drives: its frames side by side in a large world, which
 * the web view scrolls and zooms, or which follows native's camera once
 * native announced `camera`; a marker's layer then names the camera the
 * layers show. It paints nothing behind the frames, so native's backdrop
 * shows through the web view. The frames leave pointer events to
 * native but stay in the accessibility tree, so assistive technology and UI
 * tests read the canvas. They mount in the order of their ids, since a frame
 * moved in the document loads anew. The first frames show at once when ready, as
 * native covers the canvas until then; one added later fades in. Answers the
 * camera and frame messages and reports `frames.layout`.
 */
export function NativeCanvas({
  content,
  docKey,
  children,
  overlay,
  interactiveFrameId = null,
}: NativeCanvasProps) {
  const { value, rootRef, contentRef } = useNativeCanvas()
  const cameraRef = useRef<HTMLDivElement>(null)
  const markerRef = useRef<HTMLDivElement>(null)
  const followsCamera = useNativeCapability('camera')
  const inMountOrder = useMemo(
    () => value.frames.toSorted((a, b) => a.id.localeCompare(b.id)),
    [value.frames],
  )
  const viewport = VIEWPORTS[followsCamera ? 'camera' : 'scroll']
  const camera = useMemo<CameraElements>(() => ({ cameraRef, markerRef }), [])
  return (
    <CanvasContext value={value}>
      {/* First in the page: native takes the first layer of the marker's size. */}
      {followsCamera && (
        <div
          ref={markerRef}
          className={styles['marker']}
          data-testid="native-canvas-marker"
        />
      )}
      <div
        ref={rootRef}
        className={styles['root']}
        style={viewport.root}
        data-viewport={viewport.name}
        data-testid="native-canvas"
      >
        <div
          ref={cameraRef}
          className={styles['camera']}
          style={viewport.camera}
          data-layered={followsCamera || undefined}
        >
          <div ref={contentRef} className={styles['world']}>
            {inMountOrder.map((frame) => (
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
      <CanvasBridge camera={followsCamera ? camera : null} />
      {children}
    </CanvasContext>
  )
}
