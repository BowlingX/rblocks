'use client';

import { useMemo } from 'react';
import { useDocument } from '@/components/cms/TestHocuspocus';
import { createExampleDocument } from '@/lib/cms/example';
import { componentRegistry } from '@/lib/cms/registry';
import { PageRenderer } from '@/lib/cms/renderer';
import { EditorLayout } from '@/lib/components/ui/layout/editor-layout';
import { ResizableSidebar } from '@/lib/components/ui/layout/resizable-sidebar';
import { EditorCanvas, EditorCanvasProvider } from './canvas';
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

  // FIXME: Won't stay in here
  const { doc } = useMemo(
    () => (synced && document ? createExampleDocument(document) : {}),
    [document, synced],
  );

  return (
    <EditorCanvasProvider>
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
            <EditorCanvas center="horizontal">
              {/* RichText editor overlay - INSIDE canvas (scales with zoom) */}
              <RichTextEditorOverlay doc={doc} />

              {/* Event layer - INSIDE canvas (doesn't block zoom/pan) */}
              <EditorEventLayer doc={doc} />

              <div className={styles.canvasContent}>
                <EditorIframe id="page-1" style={{ width: 1024 }}>
                  {doc && (
                    <PageRenderer doc={doc} registry={componentRegistry} />
                  )}
                </EditorIframe>
                <EditorIframe id="page-2" style={{ width: 480 }}>
                  {doc && (
                    <PageRenderer doc={doc} registry={componentRegistry} />
                  )}
                </EditorIframe>
              </div>
            </EditorCanvas>
          </EditorDragWrapper>
        </EditorLayout.Main>
        {doc && (
          <ResizableSidebar position="right" header="Inspector">
            <ComponentPropsForm doc={doc} registry={componentRegistry} />
          </ResizableSidebar>
        )}
      </EditorLayout.Root>
    </EditorCanvasProvider>
  );
}
