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

import { useEditorCanvasStore } from '../canvas/editor-canvas-context.js'
import { useDocumentNavigation } from '../document-navigation.js'
import { useDocumentSyncStore } from '../document-sync-store.js'
import {
  useEditorFrameList,
  useHasFixedFrames,
} from '../editor-frames-context.js'
import { useEditorStore } from '../editor-store-context.js'
import { AddFrameButton } from '../frames/add-frame-button.js'
import { FrameWidthButton } from '../frames/frame-width-button.js'
import { rectsEqual } from '../store.js'
import { useIframeLayoutMeasure } from '../use-iframe-layout-measure.js'
import { EmptyDocumentAddButton } from './empty-document-add-button.js'
import { FRAME_LABEL_SPACE } from './frame-label.js'
import { useOverlayGesturePassthrough } from './use-overlay-gesture-passthrough.js'
import styles from './viewport-info-overlay.module.css'

type FrameRects = Record<string, OverlayRect | null>

function measureFrameRect(
  iframes: Map<string, RegisteredIframe>,
  id: string,
): OverlayRect | null {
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
  }
}

function sameRects(
  frames: readonly EditorFrame[],
  a: FrameRects,
  b: FrameRects,
) {
  return (
    Object.keys(a).length === Object.keys(b).length &&
    frames.every((frame) =>
      rectsEqual(a[frame.id] ?? null, b[frame.id] ?? null),
    )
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
 * frame; hidden while the canvas transforms, like the other editor overlays.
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

  const [rects, setRects] = useState<FrameRects>({})
  const revealAdded = useRevealAddedFrame(frameList, rects)

  const measure = useCallback(() => {
    setRects((previous) => {
      const next: FrameRects = Object.fromEntries(
        frameList.map((frame) => [
          frame.id,
          measureFrameRect(iframes, frame.id),
        ]),
      )
      return sameRects(frameList, previous, next) ? previous : next
    })
  }, [iframes, frameList])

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
          <ViewportInfoBar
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
