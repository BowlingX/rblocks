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
  editorRichTextActivation,
  RichTextEditorOverlay,
  UndoManagerProvider,
  useEditorInstanceId,
  useEditorStoreApi,
} from '@rblocks/core/editor'
import {
  useRegisterEditorApi,
  useRegisterRenderError,
} from '@rblocks/core/editor/canvas-controls'
import { useCanvasControls } from '@rblocks/core/ui/canvas'
import { makeYDoc } from '@rblocks/core/yjs'
import { createPortal } from 'react-dom'

import { PreviewFrame, PreviewTheme } from '@/components/mdx/preview-card'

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

interface ExampleRendererProps<T extends SchemaRegistry> {
  doc: PageDocument<T>
  registry: ComponentRegistry<T>
}

function ExampleRenderer<T extends SchemaRegistry>({
  doc,
  registry,
}: ExampleRendererProps<T>) {
  const registerEditorApi = useRegisterEditorApi()
  const registerRenderError = useRegisterRenderError()
  return (
    <PageRenderer
      doc={doc}
      registry={registry}
      editorMode
      registerEditorApi={registerEditorApi}
      registerRenderError={registerRenderError}
      richTextActivation={editorRichTextActivation}
    />
  )
}

function ExampleOverlay({ doc }: { doc: PageDocument<SchemaRegistry> }) {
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
  const store = useEditorStoreApi()
  const instanceId = useEditorInstanceId()

  useEffect(() => {
    const controller = new AbortController()
    window.addEventListener(
      'scroll',
      () => {
        const state = store.getState()
        state.setSelected(null)
        state.setHovered(null)
      },
      { capture: true, passive: true, signal: controller.signal },
    )
    return () => controller.abort()
  }, [store])

  const iframeStyle = useMemo(
    () => ({ width: contentWidth, minHeight: 0 }),
    [contentWidth],
  )

  const rootStyle = useMemo(() => ({ height }), [height])

  return (
    <div
      data-editor-instance={instanceId ?? undefined}
      className="not-prose relative overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800"
      style={rootStyle}
    >
      <EditorCanvas maxZoom={maxZoom} style={canvasStyle}>
        <RichTextEditorOverlay />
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
  /** Seeds the fresh document; defaults to one node of the registry's first type. */
  seed?: (doc: PageDocument<T>) => void
  height?: number
  contentWidth?: number
  fitPadding?: number
  maxZoom?: number
}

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
    // oxlint-disable-next-line react-doctor/no-prop-callback-in-render -- runs once in the lazy state initializer to seed the new document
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
            <ExampleOverlay doc={doc} />
            <CanvasStage
              doc={doc}
              iframeId={iframeId}
              height={height}
              contentWidth={contentWidth}
              fitPadding={fitPadding}
              maxZoom={maxZoom}
            >
              <ExampleRenderer doc={doc} registry={registry} />
            </CanvasStage>
          </EditorDragWrapper>
        </EditorCanvasProvider>
      </UndoManagerProvider>
    </PreviewFrame>
  )
}
