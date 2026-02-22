'use client'

import { useEffect, useMemo } from 'react'
import { useDocument } from '@/components/cms/TestHocuspocus'
import { createExampleDocument } from '@/lib/cms/example'
import type { ResolveAction } from '@/lib/cms/external-data'
import { createExternalDataStore } from '@/lib/cms/external-data'
import { componentRegistry } from '@/lib/cms/registry'
import { PageRenderer } from '@/lib/cms/renderer'
import { EditorLayout } from '@/lib/components/ui/layout/editor-layout'
import { ResizableSidebar } from '@/lib/components/ui/layout/resizable-sidebar'
import { EditorCanvas, EditorCanvasProvider } from './canvas'
import { EditorDragWrapper } from './drag/editor-drag-wrapper'
import { NodeMoveHandler } from './drag/move-handler'
import styles from './editor.module.css'
import { EditorEventLayer } from './event-layer/editor-event-layer'
import { EditorIframe } from './iframe/editor-iframe'
import { EditorVisualOverlay } from './overlays/visual-overlay'
import { RichTextEditorOverlay } from './richtext/richtext-overlay'
import { ComponentPropsForm } from './sidebar/component-props-form'
import { DocumentTree } from './sidebar/document-tree'
import { UndoManagerProvider } from './undo-context'

interface EditorProps {
  resolve: ResolveAction
}

export function Editor({ resolve }: EditorProps) {
  const { document, synced } = useDocument()

  // FIXME: Won't stay in here
  const { doc } = useMemo(
    () => (synced && document ? createExampleDocument(document) : {}),
    [document, synced],
  )

  const externalDataStore = useMemo(
    () => (doc ? createExternalDataStore({ doc, resolve }) : undefined),
    [doc, resolve],
  )

  useEffect(() => {
    return () => externalDataStore?.dispose()
  }, [externalDataStore])

  if (!doc) {
    return null
  }

  return (
    <UndoManagerProvider undoManager={doc.undoManager}>
      <EditorCanvasProvider>
        <EditorLayout.Root>
          <ResizableSidebar position="left" header="Layers">
            <div style={{ display: 'flex', gap: 4, padding: '4px 8px' }}>
              <button
                type="button"
                style={{ fontSize: 12, padding: '2px 6px' }}
                onClick={() =>
                  doc.addNode('root', 'productList', { title: 'Products' })
                }
              >
                + ProductList
              </button>
              <button
                type="button"
                style={{ fontSize: 12, padding: '2px 6px' }}
                onClick={() => doc.addNode('root', 'stack')}
              >
                + Stack
              </button>
            </div>
            <DocumentTree doc={doc} iframeId="page-1" />
          </ResizableSidebar>
          <EditorLayout.Main>
            <EditorDragWrapper>
              <EditorVisualOverlay />
              <NodeMoveHandler doc={doc} />
              <EditorCanvas center="horizontal">
                <RichTextEditorOverlay doc={doc} />
                <EditorEventLayer doc={doc} />
                <div className={styles.canvasContent}>
                  <EditorIframe id="page-1" style={{ width: 1024 }}>
                    <PageRenderer
                      doc={doc}
                      registry={componentRegistry}
                      externalDataStore={externalDataStore}
                    />
                  </EditorIframe>
                  <EditorIframe id="page-2" style={{ width: 480 }}>
                    <PageRenderer
                      doc={doc}
                      registry={componentRegistry}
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
              registry={componentRegistry}
              externalDataStore={externalDataStore}
            />
          </ResizableSidebar>
        </EditorLayout.Root>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}
