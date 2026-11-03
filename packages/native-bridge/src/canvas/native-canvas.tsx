'use client'

import {
  type CSSProperties,
  memo,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { CanvasFrame, type RegisteredIframe } from '@rblocks/core/frame'
import { type Transform, useCameraTransform } from '@rblocks/core/ui/canvas'
import {
  DEFAULT_FRAMES,
  type EditorFrame,
  editorFrameList,
} from '@rblocks/core/viewport'
import { useStore } from 'zustand'

import { backdropGrid } from './camera.js'
import { CanvasContext, type CanvasValue, useCanvas } from './canvas-context.js'
import { type CanvasStore, createCanvasStore } from './canvas-store.js'
import styles from './canvas.module.css'
import { useCameraHandlers, useFramesLayout } from './use-canvas-bridge.js'

const FRAMES = editorFrameList(DEFAULT_FRAMES)

export interface NativeCanvasProps {
  /** Rendered in every frame, e.g. the page. */
  content: ReactNode
  /** Names the document shown; a new key hides the frames until their layout settles. */
  docKey: string
  /** Rendered beside the canvas with access to it, e.g. the reporters of the surface. */
  children?: ReactNode
  /** Rendered over the frames inside the canvas, e.g. the mask around a field edited in place. */
  overlay?: ReactNode
  /** The frame that takes pointer events, e.g. for editing inside it. */
  interactiveFrameId?: string | null
}

function paintBackdrop(
  element: HTMLElement | null,
  transform: Transform,
  previous?: Transform,
) {
  if (!element) return
  const { offset, fade } = backdropGrid(transform)
  element.style.transform = offset
  if (previous?.scale === transform.scale) return
  element.style.setProperty('--grid-fine-opacity', fade)
}

function useCameraOutput(
  store: CanvasStore,
  move: (transform: Transform, isDragging: boolean) => void,
  backdropRef: RefObject<HTMLDivElement | null>,
) {
  useEffect(() => {
    paintBackdrop(backdropRef.current, store.getState().transform)
    return store.subscribe((state, previous) => {
      if (state.transform === previous.transform) return
      move(state.transform, false)
      paintBackdrop(backdropRef.current, state.transform, previous.transform)
    })
  }, [store, move, backdropRef])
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
      >
        {content}
      </CanvasFrame>
    </div>
  )
})

function CanvasBridge() {
  useCameraHandlers()
  useFramesLayout()
  return null
}

/**
 * The canvas native drives: its frames side by side in a world that follows
 * native's camera, over a dot grid backdrop that follows it too, in light and
 * dark. Answers the camera and frame messages and reports `frames.layout`.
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
  const backdropRef = useRef<HTMLDivElement>(null)
  const { cameraRef, contentRef, onGestureChange } = useCameraTransform({
    initialTransform: store.getState().transform,
  })
  useCameraOutput(store, onGestureChange, backdropRef)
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
      <div ref={rootRef} className={styles['root']} data-testid="native-canvas">
        <div ref={backdropRef} className={styles['backdrop']} />
        <div ref={cameraRef} className={styles['camera']}>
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
          </div>
        </div>
        {overlay}
      </div>
      <CanvasBridge />
      {children}
    </CanvasContext>
  )
}
