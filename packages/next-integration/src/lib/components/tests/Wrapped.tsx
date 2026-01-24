'use client';

import { useCallback, useMemo, useRef } from 'react';
import { useDocument } from '@/components/cms/TestHocuspocus';
import { createExampleDocument } from '@/lib/cms/example';
import { componentRegistry } from '@/lib/cms/registry';
import { PageRenderer } from '@/lib/cms/renderer';
import { FormTest } from '@/lib/components/tests/FormTest';
import { PageContent2 } from '@/lib/components/tests/mock-data';
import { NodeMoveHandler } from '@/lib/components/tests/move-handler';
import InfiniteCanvas, {
  type InfiniteCanvasRef,
} from '@/lib/components/ui/canvas/infinite-canvas';
import { EditorLayout } from '@/lib/components/ui/layout/editor-layout';
import { ResizableSidebar } from '@/lib/components/ui/layout/resizable-sidebar';
import { DocumentTree } from './document-tree';
import { EditorDragWrapper } from './editor-drag-wrapper';
import { EditorEventLayer } from './editor-event-layer';
import { EditorIframe } from './editor-iframe';
import { EditorProvider } from './editor-provider';
import { RichTextEditorOverlay } from './editor-richtext-overlay';
import { useEditorStore } from './editor-store';
import { EditorVisualOverlay } from './editor-visual-overlay';

// =============================================================================
// WRAPPED COMPONENT (main export)
// =============================================================================

export default function Wrapped() {
  const canvasRef = useRef<InfiniteCanvasRef>(null);
  const setIsCanvasTransforming = useEditorStore(
    (s) => s.setIsCanvasTransforming,
  );

  const handleTransformStart = useCallback(() => {
    setIsCanvasTransforming(true);
  }, [setIsCanvasTransforming]);

  const handleTransformEnd = useCallback(() => {
    setIsCanvasTransforming(false);
  }, [setIsCanvasTransforming]);

  const { document, synced } = useDocument();

  // FIXME: Won't stay in here
  const { doc } = useMemo(
    () => (synced && document ? createExampleDocument(document) : {}),
    [document, synced],
  );

  return (
    <EditorProvider
      transformedElementRef={{
        get current() {
          return canvasRef.current?.contentElement ?? null;
        },
      }}
    >
      <EditorLayout
        leftSidebar={
          doc && (
            <ResizableSidebar position="left" header="Layers">
              <DocumentTree doc={doc} iframeId="page-1" />
            </ResizableSidebar>
          )
        }
        rightSidebar={
          doc && (
            <ResizableSidebar position="right" header="Inspector">
              <FormTest doc={doc} registry={componentRegistry} />
            </ResizableSidebar>
          )
        }
      >
        <EditorDragWrapper>
          {/* Visual overlays - OUTSIDE canvas (don't scale with zoom) */}
          <EditorVisualOverlay />
          {doc && <NodeMoveHandler doc={doc} />}
          <InfiniteCanvas
            ref={canvasRef}
            onTransformStart={handleTransformStart}
            onTransformEnd={handleTransformEnd}
          >
            {/* RichText editor overlay - INSIDE canvas (scales with zoom) */}
            <RichTextEditorOverlay />

            {/* Event layer - INSIDE canvas (doesn't block zoom/pan) */}
            <EditorEventLayer canvasRef={canvasRef} doc={doc} />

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
      </EditorLayout>
    </EditorProvider>
  );
}
