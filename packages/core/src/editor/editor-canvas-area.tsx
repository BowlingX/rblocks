'use client'

import {
  type CSSProperties,
  type ComponentProps,
  useCallback,
  useEffect,
  useMemo,
} from 'react'

import type { ViewportPresetId } from '#ui/viewport-presets'

import { PageRenderer } from '#cms'
import { EditorCanvas, useEditorCanvasContext } from '#editor/canvas'
import { preloadRichTextField } from '#ui/form/json-form/theme/fields/richtext-field/load-richtext-field.js'

import { CanvasContextMenu } from './canvas-context-menu.js'
import { useRegisterEditorApi } from './canvas-controls/use-register-editor-api.js'
import { useRegisterRenderError } from './canvas-controls/use-register-render-error.js'
import { getChromeInsetsFor } from './canvas/chrome-insets.js'
import { useDocumentNavigation } from './document-navigation.js'
import { EditorDragWrapper } from './drag/editor-drag-wrapper.js'
import { useEditorFrameList } from './editor-frames-context.js'
import styles from './editor.module.css'
import { EmptyCanvasPlaceholder } from './empty-canvas-placeholder.js'
import { EditorEventLayer } from './event-layer/editor-event-layer.js'
import { EditorIframe } from './iframe/editor-iframe.js'
import { ViewportInfoOverlay } from './overlays/viewport-info-overlay.js'
import { EditorVisualOverlay } from './overlays/visual-overlay.js'
import { RemoteCursorLayer } from './presence/remote-cursor-layer.js'
import { RemoteEditingOverlay } from './presence/remote-editing/index.js'
import { RichTextEditorOverlay } from './richtext/richtext-overlay.js'

export interface EditorCanvasAreaProps extends Pick<
  ComponentProps<typeof EditorCanvas>,
  'viewportPadding' | 'initialView' | 'suspendKeyBindings'
> {
  /** Opens the preview for the given canvas frame viewport. */
  onPlay?: (presetId: ViewportPresetId) => void
}

export function EditorCanvasArea({
  viewportPadding: viewportPaddingProp,
  initialView,
  suspendKeyBindings,
  onPlay,
}: EditorCanvasAreaProps = {}) {
  useEffect(preloadRichTextField, [])
  const navigation = useDocumentNavigation()
  const frameList = useEditorFrameList()
  const registerEditorApi = useRegisterEditorApi()
  const registerRenderError = useRegisterRenderError()
  const { canvasRef } = useEditorCanvasContext()
  const chromePadding = useCallback(
    () => getChromeInsetsFor(canvasRef.current?.canvasElement ?? null),
    [canvasRef],
  )
  const frameStyles = useMemo(
    () =>
      new Map<string, CSSProperties>(
        frameList.map((frame) => [frame.id, { width: frame.width }]),
      ),
    [frameList],
  )
  const viewportPadding = viewportPaddingProp ?? chromePadding
  if (!navigation) return null
  const { currentDoc, registry, externalDataStore } = navigation

  return (
    <CanvasContextMenu doc={currentDoc}>
      <EditorDragWrapper doc={currentDoc}>
        {/* First overlay in DOM order: equal z-overlay surfaces (selection
            toolbar, presence) must paint above the ambient viewport bars. */}
        <ViewportInfoOverlay onPlay={onPlay} />
        <EditorVisualOverlay doc={currentDoc} />
        <RemoteEditingOverlay doc={currentDoc} />
        <EditorCanvas
          center="horizontal"
          viewportPadding={viewportPadding}
          initialView={initialView}
          suspendKeyBindings={suspendKeyBindings}
        >
          <RichTextEditorOverlay />
          <EditorEventLayer doc={currentDoc} />
          <div className={styles['canvasContent']}>
            {frameList.map((frame) => (
              <EditorIframe
                key={frame.id}
                id={frame.id}
                data-testid={
                  frame.role === 'primary' ? 'canvas-iframe' : undefined
                }
                style={frameStyles.get(frame.id)}
              >
                <PageRenderer
                  doc={currentDoc}
                  registry={registry}
                  externalDataStore={externalDataStore}
                  emptyPlaceholder={<EmptyCanvasPlaceholder />}
                  editorMode
                  registerEditorApi={registerEditorApi}
                  registerRenderError={registerRenderError}
                />
              </EditorIframe>
            ))}
          </div>
          <RemoteCursorLayer />
        </EditorCanvas>
      </EditorDragWrapper>
    </CanvasContextMenu>
  )
}
