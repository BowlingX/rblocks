'use client'

import {
  type CSSProperties,
  type ReactNode,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { cx } from 'cva'
import { useShallow } from 'zustand/react/shallow'

import type { RegisteredIframe } from '#frame'
import type { EditorFrame, ViewportFrame } from '#viewport'

import { Preview } from '#ui/preview'

import type { OverlayRect } from '../store.js'

import {
  useEditorCanvasContext,
  useEditorCanvasStore,
} from '../canvas/editor-canvas-context.js'
import { useDocumentNavigation } from '../document-navigation.js'
import { useDocumentSyncStore } from '../document-sync-store.js'
import {
  useEditorFrameList,
  useHasFixedFrames,
} from '../editor-frames-context.js'
import { useEditorStore } from '../editor-store-context.js'
import { AddFrameButton } from '../frames/add-frame-button.js'
import { FrameEdgeHandle } from '../frames/frame-edge-handle.js'
import { FrameWidthButton } from '../frames/frame-width-button.js'
import { rectsEqual } from '../store.js'
import { useIframeLayoutMeasure } from '../use-iframe-layout-measure.js'
import { EmptyDocumentAddButton } from './empty-document-add-button.js'
import { FRAME_LABEL_SPACE } from './frame-label.js'
import { useOverlayGesturePassthrough } from './use-overlay-gesture-passthrough.js'
import styles from './viewport-info-overlay.module.css'

interface FrameRect extends OverlayRect {
  /** What the canvas shows of its height; null while it is out of sight. */
  visible: OverlayRect | null
}

type FrameRects = Record<string, FrameRect | null>

function visibleRect(rect: DOMRect, canvas: DOMRect): OverlayRect | null {
  const top = Math.max(rect.top, canvas.top)
  const height = Math.min(rect.bottom, canvas.bottom) - top
  return height > 0 ? { top, left: rect.left, width: rect.width, height } : null
}

function measureFrameRect(
  iframes: Map<string, RegisteredIframe>,
  id: string,
  canvas: DOMRect | undefined,
): FrameRect | null {
  const container = iframes
    .get(id)
    ?.iframeRef.current?.closest<HTMLElement>('[data-ready]')
  if (!container) return null
  const rect = container.getBoundingClientRect()
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    visible: canvas ? visibleRect(rect, canvas) : null,
  }
}

function sameRect(a: FrameRect | null, b: FrameRect | null) {
  if (!a || !b) return a === b
  return rectsEqual(a, b) && rectsEqual(a.visible, b.visible)
}

function sameRects(
  frames: readonly EditorFrame[],
  a: FrameRects,
  b: FrameRects,
) {
  return (
    Object.keys(a).length === Object.keys(b).length &&
    frames.every(({ id }) => sameRect(a[id] ?? null, b[id] ?? null))
  )
}

interface ViewportInfoBarProps {
  frame: EditorFrame
  rect: OverlayRect
  hidden: boolean
  onPlay?: (frame: ViewportFrame) => void
  suffix?: ReactNode
  action?: ReactNode
}

function ViewportInfoBar({
  frame,
  rect,
  hidden,
  onPlay,
  suffix,
  action,
}: ViewportInfoBarProps) {
  const barRef = useRef<HTMLDivElement>(null)
  const isFixed = useHasFixedFrames()
  useOverlayGesturePassthrough(barRef)

  const handlePlay = useCallback(() => {
    onPlay?.(frame)
  }, [onPlay, frame])

  const style = useMemo<CSSProperties>(
    () => ({
      top: rect.top - FRAME_LABEL_SPACE,
      left: rect.left,
      width: rect.width,
      height: FRAME_LABEL_SPACE,
    }),
    [rect],
  )

  return (
    <div
      ref={barRef}
      data-canvas-overlay="true"
      className={cx(styles['bar'], hidden && styles['isHidden'])}
      style={style}
    >
      <Preview.ViewportInfo
        presetId={frame.viewport}
        width={
          isFixed ? (
            frame.width
          ) : (
            <FrameWidthButton id={frame.sizeId} width={frame.width} />
          )
        }
        onPlay={onPlay ? handlePlay : undefined}
        suffix={suffix}
        action={action}
      />
    </div>
  )
}

/** The bar above a frame and, where people can change it, the handle on its edge. */
function FrameChrome({
  rect,
  ...props
}: Omit<ViewportInfoBarProps, 'rect'> & { rect: FrameRect }) {
  const { frame, hidden } = props
  const isFixed = useHasFixedFrames()
  return (
    <>
      <ViewportInfoBar {...props} rect={rect} />
      {!isFixed && rect.visible && (
        <FrameEdgeHandle frame={frame} rect={rect.visible} hidden={hidden} />
      )}
    </>
  )
}

/** Brings a frame into view once it has its place; returns how to name one just added. */
function useRevealAddedFrame(
  frames: readonly EditorFrame[],
  rects: FrameRects,
) {
  const scrollToRect = useEditorCanvasStore((s) => s.scrollToRect)
  const added = useRef<string | null>(null)
  useEffect(() => {
    const frame = frames.find(({ sizeId }) => sizeId === added.current)
    const rect = frame && rects[frame.id]
    if (!rect) return
    added.current = null
    scrollToRect({ ...rect, height: 1 })
  }, [frames, rects, scrollToRect])
  return useCallback((id: string) => {
    added.current = id
  }, [])
}

export interface ViewportInfoOverlayProps {
  onPlay?: (frame: ViewportFrame) => void
}

/**
 * Screen-space bars above each canvas frame with the frame's viewport and its
 * width, which opens its controls, and on the first one the + that adds a
 * frame, and a handle on each frame's right edge that drags its width; hidden
 * while the canvas transforms, like the other editor overlays.
 */
export const ViewportInfoOverlay = memo(function ViewportInfoOverlay({
  onPlay,
}: ViewportInfoOverlayProps) {
  const frameList = useEditorFrameList()
  const isFixed = useHasFixedFrames()
  const doc = useDocumentNavigation()?.currentDoc
  const { iframes, isCanvasTransforming } = useEditorStore(
    useShallow((s) => ({
      iframes: s.iframes,
      isCanvasTransforming: s.isCanvasTransforming,
    })),
  )
  const documentLoading = useDocumentSyncStore(
    (s) => s.lifecycle === 'loading' || s.lifecycle === 'switching',
  )
  const hidden = isCanvasTransforming || documentLoading

  const { canvasRef } = useEditorCanvasContext()
  const [rects, setRects] = useState<FrameRects>({})
  const revealAdded = useRevealAddedFrame(frameList, rects)

  const measure = useCallback(() => {
    const canvas = canvasRef.current?.canvasElement?.getBoundingClientRect()
    setRects((previous) => {
      const next: FrameRects = Object.fromEntries(
        frameList.map((frame) => [
          frame.id,
          measureFrameRect(iframes, frame.id, canvas),
        ]),
      )
      return sameRects(frameList, previous, next) ? previous : next
    })
  }, [iframes, frameList, canvasRef])

  // Layout effect: the bars un-hide in the same commit that ends a
  // transform or document load, so they must be re-measured before that
  // frame paints.
  useLayoutEffect(() => {
    if (hidden) return
    measure()
  }, [hidden, measure])

  const frameIds = useMemo(
    () => frameList.map((frame) => frame.id),
    [frameList],
  )
  useIframeLayoutMeasure(frameIds, measure)

  return (
    <>
      {frameList.map((frame) => {
        const rect = rects[frame.id]
        if (!rect) return null
        return (
          <FrameChrome
            key={frame.id}
            frame={frame}
            rect={rect}
            hidden={hidden}
            onPlay={onPlay}
            suffix={
              frame.role === 'primary' &&
              doc && <EmptyDocumentAddButton doc={doc} />
            }
            action={
              frame.role === 'primary' &&
              !isFixed && <AddFrameButton onAdd={revealAdded} />
            }
          />
        )
      })}
    </>
  )
})
