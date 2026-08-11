'use client'

import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react'

import type {
  ComponentRegistry,
  PageDocument,
  SchemaRegistry,
} from '@rblocks/core/cms'

import {
  createPageDocument,
  deriveSchemaRegistry,
  PageRenderer,
} from '@rblocks/core/cms'
import {
  EditorCanvas,
  EditorCanvasProvider,
  EditorDragWrapper,
  EditorEventLayer,
  EditorIframe,
  EditorVisualOverlay,
  UndoManagerProvider,
  useEditorCanvasContext,
  useEditorStore,
} from '@rblocks/core/editor'
import { registerEditorApiHandle } from '@rblocks/core/editor/canvas-controls'
import { useCanvasControls } from '@rblocks/core/ui/canvas'
import { makeYDoc } from '@rblocks/core/yjs'
import { createPortal } from 'react-dom'

import { PreviewFrame, PreviewTheme } from '../../mdx/preview-card'

const canvasStyle: CSSProperties = {
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
}

const contentPaddingStyle: CSSProperties = { padding: 48 }

function FittedIframe({
  fitPadding,
  ...props
}: ComponentProps<typeof EditorIframe> & { fitPadding: number }) {
  const { fitToContent } = useCanvasControls()

  const handleRevealed = useCallback(
    () => fitToContent({ padding: fitPadding, immediate: true }),
    [fitToContent, fitPadding],
  )

  return <EditorIframe {...props} onRevealed={handleRevealed} />
}

interface ExampleOverlayProps {
  doc: PageDocument<SchemaRegistry>
  iframeId: string
}

function ExampleOverlay({ doc, iframeId }: ExampleOverlayProps) {
  const owns = useEditorStore(
    (s) => (s.selectedIframeId ?? s.hoveredIframeId) === iframeId,
  )
  if (!owns) return null
  return createPortal(
    <PreviewTheme>
      <EditorVisualOverlay doc={doc} />
    </PreviewTheme>,
    document.body,
  )
}

interface CanvasStageProps {
  doc: PageDocument<SchemaRegistry>
  iframeId: string
  height: number
  contentWidth: number
  fitPadding: number
  maxZoom: number
  children: ReactNode
}

function CanvasStage({
  doc,
  iframeId,
  height,
  contentWidth,
  fitPadding,
  maxZoom,
  children,
}: CanvasStageProps) {
  const { canvasRef } = useEditorCanvasContext()

  const activate = useCallback(() => {
    const canvas = canvasRef.current
    const state = useEditorStore.getState()
    if (
      !canvas?.canvasElement ||
      state.canvasElement === canvas.canvasElement
    ) {
      return
    }
    state.setCanvasElement(canvas.canvasElement)
    state.setTransformedElementRef({
      get current() {
        return canvasRef.current?.contentElement ?? null
      },
    })
  }, [canvasRef])

  useEffect(() => {
    const release = () => {
      const state = useEditorStore.getState()
      if (state.selectedIframeId === iframeId) state.setSelected(null)
      if (state.hoveredIframeId === iframeId) state.setHovered(null)
    }
    window.addEventListener('scroll', release, { capture: true, passive: true })
    return () =>
      window.removeEventListener('scroll', release, { capture: true })
  }, [iframeId])

  const iframeStyle = useMemo(
    () => ({ width: contentWidth, minHeight: 0 }),
    [contentWidth],
  )

  const rootStyle = useMemo(() => ({ height }), [height])

  return (
    <div
      onPointerEnter={activate}
      onFocus={activate}
      className="not-prose relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800"
      style={rootStyle}
    >
      <EditorCanvas maxZoom={maxZoom} style={canvasStyle}>
        <EditorEventLayer doc={doc} />
        <div style={contentPaddingStyle}>
          <FittedIframe
            id={iframeId}
            style={iframeStyle}
            fitPadding={fitPadding}
          >
            {children}
          </FittedIframe>
        </div>
      </EditorCanvas>
    </div>
  )
}

interface CanvasExampleProps<T extends SchemaRegistry> {
  registry: ComponentRegistry<T>
  /**
   * Seeds the fresh document. Defaults to adding the registry's first
   * component type with its default values.
   */
  seed?: (doc: PageDocument<T>) => void
  height?: number
  contentWidth?: number
  fitPadding?: number
  maxZoom?: number
}

/**
 * Chrome-free editor canvas for MDX examples: one document, one iframe,
 * fitted to the wrapper once the iframe reveals.
 */
export function CanvasExample<T extends SchemaRegistry>({
  registry,
  seed,
  height = 420,
  contentWidth = 720,
  fitPadding = 48,
  maxZoom = 1,
}: CanvasExampleProps<T>) {
  const iframeId = useId()

  const [doc] = useState(() => {
    const pageDoc = createPageDocument({
      ydoc: makeYDoc(),
      registry: deriveSchemaRegistry(registry),
    })
    const firstType = Object.keys(registry)[0] as keyof T & string
    if (seed) seed(pageDoc)
    else pageDoc.addNode('root', firstType)
    pageDoc.undoManager.clear()
    return pageDoc
  })

  return (
    <PreviewFrame>
      <UndoManagerProvider undoManager={doc.undoManager}>
        <EditorCanvasProvider>
          <EditorDragWrapper doc={doc}>
            <ExampleOverlay doc={doc} iframeId={iframeId} />
            <CanvasStage
              doc={doc}
              iframeId={iframeId}
              height={height}
              contentWidth={contentWidth}
              fitPadding={fitPadding}
              maxZoom={maxZoom}
            >
              <PageRenderer
                doc={doc}
                registry={registry}
                editorMode
                registerEditorApi={registerEditorApiHandle}
              />
            </CanvasStage>
          </EditorDragWrapper>
        </EditorCanvasProvider>
      </UndoManagerProvider>
    </PreviewFrame>
  )
}
