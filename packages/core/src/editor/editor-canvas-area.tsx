'use client'

import type { ComponentProps } from 'react'

import { PageRenderer } from '#cms'
import { EditorCanvas } from '#editor/canvas'

import { CanvasContextMenu } from './canvas-context-menu.js'
import { registerEditorApiHandle } from './canvas-controls/api-registry.js'
import { getChromeInsets } from './canvas/chrome-insets.js'
import { useDocumentNavigation } from './document-navigation.js'
import { EditorDragWrapper } from './drag/editor-drag-wrapper.js'
import styles from './editor.module.css'
import { EmptyCanvasPlaceholder } from './empty-canvas-placeholder.js'
import { EditorEventLayer } from './event-layer/editor-event-layer.js'
import { EditorIframe } from './iframe/editor-iframe.js'
import { EditorVisualOverlay } from './overlays/visual-overlay.js'
import { RemoteCursorLayer } from './presence/remote-cursor-layer.js'
import { RemoteEditingOverlay } from './presence/remote-editing/index.js'
import { RichTextEditorOverlay } from './richtext/richtext-overlay.js'

export function EditorCanvasArea({
  viewportPadding = getChromeInsets,
  initialView,
}: Pick<
  ComponentProps<typeof EditorCanvas>,
  'viewportPadding' | 'initialView'
> = {}) {
  const navigation = useDocumentNavigation()
  if (!navigation) return null
  const { currentDoc, registry, externalDataStore } = navigation

  return (
    <CanvasContextMenu doc={currentDoc}>
      <EditorDragWrapper doc={currentDoc}>
        <EditorVisualOverlay doc={currentDoc} />
        <RemoteEditingOverlay doc={currentDoc} />
        <EditorCanvas
          center="horizontal"
          viewportPadding={viewportPadding}
          initialView={initialView}
        >
          <RichTextEditorOverlay />
          <EditorEventLayer doc={currentDoc} />
          <div className={styles['canvasContent']}>
            <EditorIframe
              data-testid="canvas-iframe"
              id="page-1"
              className={styles['page1']}
            >
              <PageRenderer
                doc={currentDoc}
                registry={registry}
                externalDataStore={externalDataStore}
                emptyPlaceholder={<EmptyCanvasPlaceholder />}
                editorMode
                registerEditorApi={registerEditorApiHandle}
              />
            </EditorIframe>
            <EditorIframe id="page-2" className={styles['page2']}>
              <PageRenderer
                doc={currentDoc}
                registry={registry}
                externalDataStore={externalDataStore}
                emptyPlaceholder={<EmptyCanvasPlaceholder />}
                editorMode
                registerEditorApi={registerEditorApiHandle}
              />
            </EditorIframe>
          </div>
          <RemoteCursorLayer />
        </EditorCanvas>
      </EditorDragWrapper>
    </CanvasContextMenu>
  )
}
