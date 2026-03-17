'use client'

import type { ReactNode } from 'react'
import {
  type ComponentRegistry,
  type ExternalDataStore,
  type PageDocument,
  PageRenderer,
  type SchemaRegistry,
} from '#cms'
import { EditorLayout } from '#ui/layout/editor-layout'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { EditorCanvas, EditorCanvasProvider } from './canvas'
import { EditorDragWrapper } from './drag/editor-drag-wrapper'
import { NodeMoveHandler } from './drag/move-handler'
import styles from './editor.module.css'
import { EditorEventLayer } from './event-layer/editor-event-layer'
import { EditorIframe } from './iframe/editor-iframe'
import { EditorVisualOverlay } from './overlays/visual-overlay'
import { RichTextEditorOverlay } from './richtext/richtext-overlay'
import { AddComponentPopover } from './sidebar/add-component-popover'
import { ComponentPropsForm } from './sidebar/component-props-form'
import { DocumentTree } from './sidebar/document-tree'
import { UndoManagerProvider } from './undo-context'

export interface EditorProps {
  registry: ComponentRegistry<SchemaRegistry>
  doc: PageDocument<SchemaRegistry>
  externalDataStore?: ExternalDataStore<SchemaRegistry>
  layerActions?: ReactNode
}

export function Editor({
  registry,
  doc,
  externalDataStore,
  layerActions,
}: EditorProps) {
  return (
    <UndoManagerProvider undoManager={doc.undoManager}>
      <EditorCanvasProvider>
        <EditorLayout.Root>
          <ResizableSidebar
            position="left"
            header="Layers"
            headerSuffix={<AddComponentPopover registry={registry} />}
          >
            {layerActions}
            <DocumentTree doc={doc} iframeId="page-1" />
          </ResizableSidebar>
          <EditorLayout.Main>
            <EditorDragWrapper doc={doc}>
              <EditorVisualOverlay />
              <NodeMoveHandler doc={doc} />
              <EditorCanvas center="horizontal">
                <RichTextEditorOverlay doc={doc} />
                <EditorEventLayer doc={doc} />
                <div className={styles.canvasContent}>
                  <EditorIframe id="page-1" style={{ width: 1024 }}>
                    <PageRenderer
                      doc={doc}
                      registry={registry}
                      externalDataStore={externalDataStore}
                    />
                  </EditorIframe>
                  <EditorIframe id="page-2" style={{ width: 480 }}>
                    <PageRenderer
                      doc={doc}
                      registry={registry}
                      externalDataStore={externalDataStore}
                    />
                  </EditorIframe>
                </div>
              </EditorCanvas>
            </EditorDragWrapper>
          </EditorLayout.Main>
          <ResizableSidebar position="right" header="Inspector">
            <ComponentPropsForm
              doc={doc}
              registry={registry}
              externalDataStore={externalDataStore}
            />
          </ResizableSidebar>
        </EditorLayout.Root>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}
