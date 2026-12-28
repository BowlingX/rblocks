'use client'

import {
  type CSSProperties,
  type ComponentProps,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import type { EditorFrame, ViewportFrame } from '#viewport'

import { EditorCanvas, useEditorCanvasContext } from '#editor/canvas'
import { resolveInsets } from '#ui/canvas'
import { preloadRichTextField } from '#ui/form/json-form/theme/fields/richtext-field/load-richtext-field.js'

import { CanvasContextMenu } from './canvas-context-menu.js'
import { CanvasSkeleton } from './canvas-skeleton.js'
import { getChromeInsetsFor } from './canvas/chrome-insets.js'
import { NodeClipboardToast } from './clipboard/node-clipboard-toast.js'
import {
  type DocumentNavigationContextValue,
  useDocumentNavigation,
} from './document-navigation.js'
import { EditorDragWrapper } from './drag/editor-drag-wrapper.js'
import { useEditorFrameList } from './editor-frames-context.js'
import { EditorPageRenderer } from './editor-page-renderer.js'
import styles from './editor.module.css'
import { EmptyCanvasPlaceholder } from './empty-canvas-placeholder.js'
import { EditorEventLayer } from './event-layer/editor-event-layer.js'
import { EditorIframe } from './iframe/editor-iframe.js'
import { NodeShortcuts } from './node-keys/node-shortcuts.js'
import { FRAME_LABEL_SPACE } from './overlays/frame-label.js'
import { ViewportInfoOverlay } from './overlays/viewport-info-overlay.js'
import { EditorVisualOverlay } from './overlays/visual-overlay.js'
import { RemoteCursorLayer } from './presence/remote-cursor-layer.js'
import { RemoteEditingOverlay } from './presence/remote-editing/index.js'
import { RichTextEditorOverlay } from './richtext/richtext-overlay.js'

export interface EditorCanvasAreaProps extends Pick<
  ComponentProps<typeof EditorCanvas>,
  'viewportPadding' | 'initialView' | 'suspendKeyBindings'
> {
  /** Opens the preview at the size of the given canvas frame. */
  onPlay?: (frame: ViewportFrame) => void
  emptyPlaceholder?: ReactNode
  onReady?: () => void
}

interface CanvasFramesProps extends Pick<
  DocumentNavigationContextValue,
  'currentDoc' | 'registry' | 'externalDataStore'
> {
  emptyPlaceholder: ReactNode
  onRevealed: () => void
}

function CanvasPage({
  frame: { id, role, width, height },
  onRevealed,
  children,
}: {
  frame: EditorFrame
  onRevealed: () => void
  children: ReactNode
}) {
  const isPrimary = role === 'primary'
  const style = useMemo<CSSProperties>(() => ({ width }), [width])
  return (
    <EditorIframe
      id={id}
      data-testid={isPrimary ? 'canvas-iframe' : undefined}
      data-canvas-fit={isPrimary || undefined}
      style={style}
      viewportHeight={height}
      onRevealed={isPrimary ? onRevealed : undefined}
    >
      {children}
    </EditorIframe>
  )
}

/** The document in each frame, as one element: a frame that gets another width renders no page again. */
function CanvasFrames({
  currentDoc,
  registry,
  externalDataStore,
  emptyPlaceholder,
  onRevealed,
}: CanvasFramesProps) {
  const frameList = useEditorFrameList()
  const page = useMemo(
    () => (
      <EditorPageRenderer
        doc={currentDoc}
        registry={registry}
        externalDataStore={externalDataStore}
        emptyPlaceholder={
          <EmptyCanvasPlaceholder>{emptyPlaceholder}</EmptyCanvasPlaceholder>
        }
      />
    ),
    [currentDoc, registry, externalDataStore, emptyPlaceholder],
  )
  return (
    <div className={styles['canvasContent']}>
      {frameList.map((frame) => (
        <CanvasPage key={frame.id} frame={frame} onRevealed={onRevealed}>
          {page}
        </CanvasPage>
      ))}
    </div>
  )
}

/** Calls `onReady` once the frames show. */
function useRevealed(onReady: (() => void) | undefined) {
  const [revealed, setRevealed] = useState(false)
  const markRevealed = useCallback(() => setRevealed(true), [])
  const announceReady = useEffectEvent(() => onReady?.())
  useEffect(() => {
    if (revealed) announceReady()
  }, [revealed])
  return { revealed, markRevealed }
}

export function EditorCanvasArea({
  viewportPadding: viewportPaddingProp,
  initialView = 'fit-width',
  suspendKeyBindings,
  onPlay,
  emptyPlaceholder,
  onReady,
}: EditorCanvasAreaProps = {}) {
  useEffect(preloadRichTextField, [])
  const navigation = useDocumentNavigation()
  const { canvasRef } = useEditorCanvasContext()
  const viewportPadding = useCallback(() => {
    const insets = resolveInsets(
      viewportPaddingProp ??
        getChromeInsetsFor(canvasRef.current?.canvasElement ?? null),
    )
    return { ...insets, top: insets.top + FRAME_LABEL_SPACE }
  }, [viewportPaddingProp, canvasRef])
  const { revealed, markRevealed } = useRevealed(onReady)
  const skeleton = revealed ? null : (
    <CanvasSkeleton framePadding={viewportPadding} />
  )
  if (!navigation) return skeleton
  const { currentDoc } = navigation

  return (
    <>
      <CanvasContextMenu doc={currentDoc}>
        <NodeShortcuts doc={currentDoc} suspended={suspendKeyBindings} />
        <NodeClipboardToast />
        <EditorDragWrapper doc={currentDoc}>
          {/* First overlay in DOM order: equal z-overlay surfaces (selection
            toolbar, presence) must paint above the ambient viewport bars. */}
          <ViewportInfoOverlay onPlay={onPlay} />
          <EditorVisualOverlay doc={currentDoc} />
          <RemoteEditingOverlay doc={currentDoc} />
          <EditorCanvas
            viewportPadding={viewportPadding}
            initialView={initialView}
            suspendKeyBindings={suspendKeyBindings}
          >
            <RichTextEditorOverlay />
            <EditorEventLayer doc={currentDoc} />
            <CanvasFrames
              {...navigation}
              emptyPlaceholder={emptyPlaceholder}
              onRevealed={markRevealed}
            />
            <RemoteCursorLayer />
          </EditorCanvas>
        </EditorDragWrapper>
      </CanvasContextMenu>
      {skeleton}
    </>
  )
}
