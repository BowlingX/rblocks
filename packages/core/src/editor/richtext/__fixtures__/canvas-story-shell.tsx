'use client'

import type { ComponentProps, ReactNode } from 'react'

import type * as Y from 'yjs'

import {
  EditorDragWrapper,
  EditorEventLayer,
  EditorIframe,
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
  doc: ComponentProps<typeof EditorDragWrapper>['doc']
  undoManager: Y.UndoManager
  iframeId: string
  children: ReactNode
}

/**
 * Canvas harness shared by the inline-richtext play stories: drag wrapper,
 * editor canvas, richtext overlay, event layer and a 600px iframe hosting the
 * rendered page.
 */
export function CanvasRichtextStoryShell({
  doc,
  undoManager,
  iframeId,
  children,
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
                  <div style={iframeBodyStyle}>{children}</div>
                </EditorIframe>
              </div>
            </EditorCanvas>
          </div>
        </EditorDragWrapper>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}
