'use client';

import { useCallback, useMemo, useRef } from 'react';
import { useDocument } from '@/components/cms/TestHocuspocus';
import { createExampleDocument } from '@/lib/cms/example';
import { componentRegistry } from '@/lib/cms/registry';
import { PageRenderer } from '@/lib/cms/renderer';
import InfiniteCanvas, {
  type InfiniteCanvasRef,
} from '@/lib/components/ui/canvas/infinite-canvas';
import { EditorLayout } from '@/lib/components/ui/layout/editor-layout';
import { ResizableSidebar } from '@/lib/components/ui/layout/resizable-sidebar';
import { EditorDragWrapper } from './drag/editor-drag-wrapper';
import { NodeMoveHandler } from './drag/move-handler';
import styles from './editor.module.css';
import { EditorEventLayer } from './event-layer/editor-event-layer';
import { EditorIframe } from './iframe/editor-iframe';
import { EditorVisualOverlay } from './overlays/visual-overlay';
import { EditorProvider } from './provider/editor-provider';
import { RichTextEditorOverlay } from './richtext/richtext-overlay';
import { ComponentPropsForm } from './sidebar/component-props-form';
import { DocumentTree } from './sidebar/document-tree';
import { useEditorStore } from './store';

// =============================================================================
// EDITOR (main export)
// =============================================================================

export default function Editor() {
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
              <ComponentPropsForm doc={doc} registry={componentRegistry} />
            </ResizableSidebar>
          )
        }
      >
        <EditorDragWrapper>
          {/* Visual overlays - OUTSIDE canvas (don't scale with zoom) */}
          <EditorVisualOverlay />
          {doc && <NodeMoveHandler doc={doc} />}
          <InfiniteCanvas
            center="horizontal"
            ref={canvasRef}
            onTransformStart={handleTransformStart}
            onTransformEnd={handleTransformEnd}
          >
            {/* RichText editor overlay - INSIDE canvas (scales with zoom) */}
            <RichTextEditorOverlay doc={doc} />

            {/* Event layer - INSIDE canvas (doesn't block zoom/pan) */}
            <EditorEventLayer canvasRef={canvasRef} doc={doc} />

            <div className={styles.canvasContent}>
              <EditorIframe id="page-1" style={{ width: 1024 }}>
                {doc && <PageRenderer doc={doc} registry={componentRegistry} />}
              </EditorIframe>
            </div>
          </InfiniteCanvas>
        </EditorDragWrapper>
      </EditorLayout>
    </EditorProvider>
  );
}
