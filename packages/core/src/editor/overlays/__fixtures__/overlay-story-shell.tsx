'use client'

import type * as Y from 'yjs'

import {
  PageRenderer,
  type ComponentRegistry,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { EditorCanvas, EditorCanvasProvider } from '#editor/canvas'

import { useRegisterRenderError } from '../../canvas-controls/use-register-render-error.js'
import { EditorDragWrapper } from '../../drag/editor-drag-wrapper.js'
import { EditorEventLayer } from '../../event-layer/editor-event-layer.js'
import { EditorIframe } from '../../iframe/editor-iframe.js'
import { UndoManagerProvider } from '../../undo-context.js'
import { EditorVisualOverlay } from '../visual-overlay.js'

const shellStyle = { width: '100vw', height: '100vh' } as const
const canvasPaddingStyle = { padding: 48 } as const
const iframeStyle = { width: 600 } as const

interface OverlayStoryShellProps {
  doc: PageDocument<SchemaRegistry>
  undoManager: Y.UndoManager
  iframeId: string
  registry: ComponentRegistry<SchemaRegistry>
}

function CanvasPageRenderer({
  doc,
  registry,
}: Pick<OverlayStoryShellProps, 'doc' | 'registry'>) {
  const registerRenderError = useRegisterRenderError()
  return (
    <PageRenderer
      doc={doc}
      registry={registry}
      editorMode
      registerRenderError={registerRenderError}
    />
  )
}

/**
 * Canvas harness for selection-overlay stories: drag wrapper, visual overlay,
 * event layer and one iframe rendering the document in editor mode.
 */
export function OverlayStoryShell({
  doc,
  undoManager,
  iframeId,
  registry,
}: OverlayStoryShellProps) {
  return (
    <UndoManagerProvider undoManager={undoManager}>
      <EditorCanvasProvider>
        <EditorDragWrapper doc={doc}>
          <EditorVisualOverlay doc={doc} />
          <div style={shellStyle}>
            <EditorCanvas>
              <EditorEventLayer doc={doc} />
              <div style={canvasPaddingStyle}>
                <EditorIframe
                  data-testid="canvas-iframe"
                  id={iframeId}
                  style={iframeStyle}
                >
                  <CanvasPageRenderer doc={doc} registry={registry} />
                </EditorIframe>
              </div>
            </EditorCanvas>
          </div>
        </EditorDragWrapper>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}
