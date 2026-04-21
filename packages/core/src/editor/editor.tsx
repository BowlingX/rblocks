'use client'

import type { ReactNode } from 'react'

import {
  type ComponentRegistry,
  type ExternalDataStore,
  type PageDocument,
  PageRenderer,
  type SchemaRegistry,
} from '#cms'
import { EditorCanvas, EditorCanvasProvider } from '#editor/canvas'
import { EditorLayout } from '#ui/layout/editor-layout'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'

import { CanvasContextMenu } from './canvas-context-menu.js'
import { DocumentBreadcrumb } from './document-breadcrumb.js'
import {
  DocumentNavigation,
  useDocumentNavigation,
} from './document-navigation.js'
import { EditorDragWrapper } from './drag/editor-drag-wrapper.js'
import styles from './editor.module.css'
import { EditorEventLayer } from './event-layer/editor-event-layer.js'
import { EditorIframe } from './iframe/editor-iframe.js'
import { EditorVisualOverlay } from './overlays/visual-overlay.js'
import { RichTextEditorOverlay } from './richtext/richtext-overlay.js'
import { AddComponentPopover } from './sidebar/add-component-popover.js'
import { ComponentPropsForm } from './sidebar/component-props-form.js'
import { DocumentTree } from './sidebar/document-tree.js'
import { UndoManagerProvider } from './undo-context.js'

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
    <DocumentNavigation
      doc={doc}
      registry={registry}
      externalDataStore={externalDataStore}
    >
      <EditorInner layerActions={layerActions} />
    </DocumentNavigation>
  )
}

function EditorInner({ layerActions }: Pick<EditorProps, 'layerActions'>) {
  const { currentDoc, registry, externalDataStore } = useDocumentNavigation()!

  return (
    <UndoManagerProvider undoManager={currentDoc.undoManager}>
      <EditorCanvasProvider>
        <EditorLayout.Root>
          <ResizableSidebar
            title="Layers"
            position="left"
            header="Layers"
            headerSuffix={<AddComponentPopover registry={registry} />}
          >
            {layerActions}
            <DocumentTree doc={currentDoc} iframeId="page-1" />
          </ResizableSidebar>
          <EditorLayout.Main>
            <DocumentBreadcrumb />
            <CanvasContextMenu doc={currentDoc}>
              <EditorDragWrapper doc={currentDoc}>
                <EditorVisualOverlay />
                <EditorCanvas center="horizontal">
                  <RichTextEditorOverlay doc={currentDoc} />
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
                      />
                    </EditorIframe>
                    <EditorIframe id="page-2" className={styles['page2']}>
                      <PageRenderer
                        doc={currentDoc}
                        registry={registry}
                        externalDataStore={externalDataStore}
                      />
                    </EditorIframe>
                  </div>
                </EditorCanvas>
              </EditorDragWrapper>
            </CanvasContextMenu>
          </EditorLayout.Main>
          <ResizableSidebar
            title="Inspector"
            position="right"
            header="Inspector"
          >
            <ComponentPropsForm
              doc={currentDoc}
              registry={registry}
              externalDataStore={externalDataStore}
            />
          </ResizableSidebar>
        </EditorLayout.Root>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}
