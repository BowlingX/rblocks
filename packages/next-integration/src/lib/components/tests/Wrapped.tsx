'use client';

import { useCallback, useMemo, useRef } from 'react';
import { useDocument } from '@/components/cms/TestHocuspocus';
import { AIPageBuilder } from '@/lib/cms/ai';
import { createExampleDocument } from '@/lib/cms/example';
import { componentRegistry } from '@/lib/cms/registry';
import { PageRenderer } from '@/lib/cms/renderer';
import { FormTest } from '@/lib/components/tests/FormTest';
import { PageContent2 } from '@/lib/components/tests/mock-data';
import { NodeMoveHandler } from '@/lib/components/tests/move-handler';
import InfiniteCanvas, {
  type InfiniteCanvasRef,
} from '@/lib/components/ui/canvas/infinite-canvas';
import { EditorDragWrapper } from './editor-drag-wrapper';
import { EditorEventLayer } from './editor-event-layer';
import { EditorIframe } from './editor-iframe';
import { EditorProvider } from './editor-provider';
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
      <EditorDragWrapper>
        {/* Visual overlays - OUTSIDE canvas (don't scale with zoom) */}
        <EditorVisualOverlay />
        {doc && (
          <div className="fixed top-[400] left-0 z-5">
            <AIPageBuilder doc={doc} registry={componentRegistry} />
          </div>
        )}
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
  );
}
