'use client'

import {
  type CSSProperties,
  type ReactNode,
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import { cx } from 'cva'
import { useShallow } from 'zustand/react/shallow'

import type { RegisteredIframe } from '#frame'
import type { EditorFrame, ViewportPresetId } from '#viewport'

import { Preview } from '#ui/preview'

import type { OverlayRect } from '../store.js'

import { useDocumentNavigation } from '../document-navigation.js'
import { useDocumentSyncStore } from '../document-sync-store.js'
import { useEditorFrameList } from '../editor-frames-context.js'
import { useEditorStore } from '../editor-store-context.js'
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
  return frames.every((frame) =>
    rectsEqual(a[frame.id] ?? null, b[frame.id] ?? null),
  )
}

interface ViewportInfoBarProps {
  viewport: ViewportPresetId
  rect: OverlayRect
  hidden: boolean
  onPlay?: (presetId: ViewportPresetId) => void
  suffix?: ReactNode
}

function ViewportInfoBar({
  viewport,
  rect,
  hidden,
  onPlay,
  suffix,
}: ViewportInfoBarProps) {
  const barRef = useRef<HTMLDivElement>(null)
  useOverlayGesturePassthrough(barRef)

  const handlePlay = useCallback(() => {
    onPlay?.(viewport)
  }, [onPlay, viewport])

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
        presetId={viewport}
        onPlay={onPlay ? handlePlay : undefined}
        suffix={suffix}
      />
    </div>
  )
}

export interface ViewportInfoOverlayProps {
  onPlay?: (presetId: ViewportPresetId) => void
}

/**
 * Screen-space bars above each canvas frame showing the frame's viewport;
 * hidden while the canvas transforms, like the other editor overlays.
 */
export const ViewportInfoOverlay = memo(function ViewportInfoOverlay({
  onPlay,
}: ViewportInfoOverlayProps) {
  const frameList = useEditorFrameList()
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
            viewport={frame.viewport}
            rect={rect}
            hidden={hidden}
            onPlay={onPlay}
            suffix={
              doc &&
              frame.viewport === 'desktop' && (
                <EmptyDocumentAddButton doc={doc} />
              )
            }
          />
        )
      })}
    </>
  )
})
