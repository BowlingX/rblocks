'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useDocument } from '@/components/cms/TestHocuspocus';
import { createExampleDocument } from '@/lib/cms/example';
import { componentRegistry } from '@/lib/cms/registry';
import { PageRenderer } from '@/lib/cms/renderer';
import { useCanvasKeyBindings } from '@/lib/components/ui/canvas/hooks/useCanvasKeyBindings';
import type { InfiniteCanvasRef } from '@/lib/components/ui/canvas/infinite-canvas';
import { EditorLayout } from '@/lib/components/ui/layout/editor-layout';
import { FloatingBottomBar } from '@/lib/components/ui/layout/floating-bottom-bar/floating-bottom-bar';
import { ResizableSidebar } from '@/lib/components/ui/layout/resizable-sidebar';
import { EditorCanvas } from './canvas';
import { EditorDragWrapper } from './drag/editor-drag-wrapper';
import { NodeMoveHandler } from './drag/move-handler';
import styles from './editor.module.css';
import { EditorEventLayer } from './event-layer/editor-event-layer';
import { EditorIframe } from './iframe/editor-iframe';
import { EditorVisualOverlay } from './overlays/visual-overlay';
import { RichTextEditorOverlay } from './richtext/richtext-overlay';
import { ComponentPropsForm } from './sidebar/component-props-form';
import { DocumentTree } from './sidebar/document-tree';

// =============================================================================
// EDITOR (main export)
// =============================================================================

export function Editor() {
  const { document, synced } = useDocument();
  const canvasRef = useRef<InfiniteCanvasRef>(null);

  const [tool, setTool] = useState<'select' | 'hand'>('select');
  const [zoom, setZoom] = useState(100);

  // Lazy ref that reads from canvasRef — works because key bindings read at event time
  const canvasElementRef = useMemo(
    () => ({
      get current() {
        return canvasRef.current?.canvasElement ?? null;
      },
    }),
    [],
  );

  const handleScaleChange = useCallback((scale: number) => {
    setZoom(Math.round(scale * 100));
  }, []);

  const handleToolChange = useCallback((newTool: 'select' | 'hand') => {
    setTool(newTool);
    canvasRef.current?.setDragModeEnabled(newTool === 'hand');
  }, []);

  const handleZoomIn = useCallback(() => {
    canvasRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    canvasRef.current?.zoomOut();
  }, []);

  const handleZoomTo100 = useCallback(() => {
    canvasRef.current?.resetView();
  }, []);

  const handleZoomToFit = useCallback(() => {
    canvasRef.current?.fitToContent();
  }, []);

  // Derive a CanvasControls ref from the InfiniteCanvasRef
  const controlsRef = useMemo(
    () => ({
      get current() {
        return canvasRef.current;
      },
    }),
    [],
  );

  // Use canvas key bindings for keyboard shortcuts
  useCanvasKeyBindings({
    controlsRef,
    tool,
    canvasRef: canvasElementRef,
  });

  // FIXME: Won't stay in here
  const { doc } = useMemo(
    () => (synced && document ? createExampleDocument(document) : {}),
    [document, synced],
  );

  return (
    <EditorLayout.Root>
      {doc && (
        <ResizableSidebar position="left" header="Layers">
          <DocumentTree doc={doc} iframeId="page-1" />
        </ResizableSidebar>
      )}
      <EditorLayout.Main>
        <EditorDragWrapper>
          {/* Visual overlays - OUTSIDE canvas (don't scale with zoom) */}
          <EditorVisualOverlay />
          {doc && <NodeMoveHandler doc={doc} />}
          <EditorCanvas
            ref={canvasRef}
            center="horizontal"
            onScaleChange={handleScaleChange}
          >
            {/* RichText editor overlay - INSIDE canvas (scales with zoom) */}
            <RichTextEditorOverlay doc={doc} />

            {/* Event layer - INSIDE canvas (doesn't block zoom/pan) */}
            <EditorEventLayer doc={doc} />

            <div className={styles.canvasContent}>
              <EditorIframe id="page-1" style={{ width: 1024 }}>
                {doc && <PageRenderer doc={doc} registry={componentRegistry} />}
              </EditorIframe>
            </div>
          </EditorCanvas>
        </EditorDragWrapper>
        <FloatingBottomBar
          tool={tool}
          onToolChange={handleToolChange}
          zoom={zoom}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomTo100={handleZoomTo100}
          onZoomToFit={handleZoomToFit}
        />
      </EditorLayout.Main>
      {doc && (
        <ResizableSidebar position="right" header="Inspector">
          <ComponentPropsForm doc={doc} registry={componentRegistry} />
        </ResizableSidebar>
      )}
    </EditorLayout.Root>
  );
}
