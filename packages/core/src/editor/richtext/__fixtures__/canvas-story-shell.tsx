'use client'

import type * as Y from 'yjs'

import type { ComponentRegistry, PageDocument, SchemaRegistry } from '#cms'

import {
  EditorDragWrapper,
  EditorEventLayer,
  EditorIframe,
  EditorPageRenderer,
  EditorVisualOverlay,
  RichTextEditorOverlay,
  UndoManagerProvider,
} from '#editor'
import { EditorCanvas, EditorCanvasProvider } from '#editor/canvas'

const shellStyle = { width: '100vw', height: '100vh' } as const
const canvasPaddingStyle = { padding: 32 } as const
const iframeStyle = { width: 600 } as const
const iframeBodyStyle = { padding: 24 } as const

interface CanvasRichtextStoryShellProps {
  doc: PageDocument<SchemaRegistry>
  registry: ComponentRegistry<SchemaRegistry>
  undoManager: Y.UndoManager
  iframeId: string
}

/**
 * Canvas harness shared by the inline-richtext play stories: drag wrapper,
 * editor canvas, richtext overlay, event layer and a 600px iframe rendering
 * the page on the editor canvas.
 */
export function CanvasRichtextStoryShell({
  doc,
  registry,
  undoManager,
  iframeId,
}: CanvasRichtextStoryShellProps) {
  return (
    <UndoManagerProvider undoManager={undoManager}>
      <EditorCanvasProvider>
        <EditorDragWrapper doc={doc}>
          <EditorVisualOverlay doc={doc} />
          <div style={shellStyle}>
            <EditorCanvas>
              <RichTextEditorOverlay />
              <EditorEventLayer doc={doc} />
              <div style={canvasPaddingStyle}>
                <EditorIframe id={iframeId} style={iframeStyle}>
                  <div style={iframeBodyStyle}>
                    <EditorPageRenderer doc={doc} registry={registry} />
                  </div>
                </EditorIframe>
              </div>
            </EditorCanvas>
          </div>
        </EditorDragWrapper>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}
