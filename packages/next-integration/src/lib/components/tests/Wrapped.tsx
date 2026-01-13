'use client'

import { useRef, useCallback, useMemo } from 'react'
import { PageRenderer } from '@/lib/cms/renderer'
import { componentRegistry } from '@/lib/cms/registry'
import InfiniteCanvas, {
  InfiniteCanvasRef,
} from '@/lib/components/ui/canvas/infinite-canvas'
import { PageContent2 } from '@/lib/components/tests/mock-data'
import { createExampleDocument } from '@/lib/cms/example'
import { useDocument } from '@/components/cms/TestHocuspocus'
import { FormTest } from '@/lib/components/tests/FormTest'
import { NodeMoveHandler } from '@/lib/components/tests/move-handler'
import { EditorProvider } from './editor-provider'
import { EditorDragWrapper } from './editor-drag-wrapper'
import { EditorVisualOverlay } from './editor-visual-overlay'
import { EditorEventLayer } from './editor-event-layer'
import { EditorIframe } from './editor-iframe'
import { useEditorStore } from './editor-store'

// =============================================================================
// WRAPPED COMPONENT (main export)
// =============================================================================

export default function Wrapped() {
  const canvasRef = useRef<InfiniteCanvasRef>(null)
  const setIsCanvasTransforming = useEditorStore((s) => s.setIsCanvasTransforming)

  const handleTransformStart = useCallback(() => {
    setIsCanvasTransforming(true)
  }, [setIsCanvasTransforming])

  const handleTransformEnd = useCallback(() => {
    setIsCanvasTransforming(false)
  }, [setIsCanvasTransforming])

  const { document, synced } = useDocument()

  // FIXME: Won't stay in here
  const { doc } = useMemo(
    () => (synced && document ? createExampleDocument(document) : {}),
    [document, synced],
  )

  return (
    <EditorProvider
      transformedElementRef={{
        get current() {
          return canvasRef.current?.contentElement ?? null
        },
      }}
    >
      <EditorDragWrapper>
        {/* Visual overlays - OUTSIDE canvas (don't scale with zoom) */}
        <EditorVisualOverlay />
        {doc && <FormTest doc={doc} registry={componentRegistry} />}
        {doc && <NodeMoveHandler doc={doc} />}
        <InfiniteCanvas
          ref={canvasRef}
          onTransformStart={handleTransformStart}
          onTransformEnd={handleTransformEnd}
        >
          {/* Event layer - INSIDE canvas (doesn't block zoom/pan) */}
          <EditorEventLayer canvasRef={canvasRef} />

          <div style={{ display: 'flex', gap: 32, padding: 32 }}>
            <EditorIframe id="page-1" style={{ width: 600 }}>
              {doc && <PageRenderer doc={doc} registry={componentRegistry} />}
            </EditorIframe>

            <EditorIframe id="page-2" style={{ width: 400 }}>
              <PageContent2 />
            </EditorIframe>
          </div>
        </InfiniteCanvas>
      </EditorDragWrapper>
    </EditorProvider>
  )
}
