'use client';

import {
  type ComponentProps,
  memo,
  useCallback,
  useEffect,
  useMemo,
} from 'react';
import { useStore } from 'zustand';
import { useCanvasKeyBindings } from '@/lib/components/ui/canvas/hooks/useCanvasKeyBindings';
import { InfiniteCanvas } from '@/lib/components/ui/canvas/infinite-canvas';
import { FloatingBottomBar } from '@/lib/components/ui/layout/floating-bottom-bar/floating-bottom-bar';
import { useEditorStore } from '../store';
import {
  useEditorCanvasContext,
  useEditorCanvasStore,
} from './editor-canvas-context';

// =============================================================================
// CanvasToolbar — reads from the store via context
// =============================================================================

function CanvasToolbar() {
  const tool = useEditorCanvasStore((s) => s.tool);
  const zoom = useEditorCanvasStore((s) => s.zoom);
  const setTool = useEditorCanvasStore((s) => s.setTool);
  const zoomIn = useEditorCanvasStore((s) => s.zoomIn);
  const zoomOut = useEditorCanvasStore((s) => s.zoomOut);
  const resetView = useEditorCanvasStore((s) => s.resetView);
  const fitToContent = useEditorCanvasStore((s) => s.fitToContent);

  return (
    <FloatingBottomBar
      tool={tool}
      onToolChange={setTool}
      zoom={zoom}
      onZoomIn={zoomIn}
      onZoomOut={zoomOut}
      onZoomTo100={resetView}
      onZoomToFit={fitToContent}
    />
  );
}

// =============================================================================
// EditorCanvas Component
// =============================================================================

type EditorCanvasProps = Omit<
  ComponentProps<typeof InfiniteCanvas>,
  'onTransformStart' | 'onTransformEnd' | 'onScaleChange' | 'ref'
>;

/**
 * EditorCanvas wraps InfiniteCanvas and automatically integrates with the
 * editor store for transform state, content element ref tracking, and
 * provides canvas controls via a Zustand store + context.
 *
 * Must be rendered inside an `<EditorCanvasProvider>`.
 */
export const EditorCanvas = memo(function EditorCanvas({
  children,
  ...canvasProps
}: EditorCanvasProps) {
  const { store, canvasRef } = useEditorCanvasContext();

  const setIsCanvasTransforming = useEditorStore(
    (s) => s.setIsCanvasTransforming,
  );
  const setTransformedElementRef = useEditorStore(
    (s) => s.setTransformedElementRef,
  );
  const setCanvasElement = useEditorStore((s) => s.setCanvasElement);

  // Register refs with the editor store on mount
  useEffect(() => {
    setTransformedElementRef({
      get current() {
        return canvasRef.current?.contentElement ?? null;
      },
    });
    setCanvasElement(canvasRef.current?.canvasElement ?? null);

    return () => {
      setCanvasElement(null);
    };
  }, [setTransformedElementRef, setCanvasElement, canvasRef]);

  // Wire onScaleChange → store
  const handleScaleChange = useCallback(
    (scale: number) => {
      store.setState({ zoom: Math.round(scale * 100) });
    },
    [store],
  );

  const handleTransformStart = useCallback(() => {
    setIsCanvasTransforming(true);
  }, [setIsCanvasTransforming]);

  const handleTransformEnd = useCallback(() => {
    setIsCanvasTransforming(false);
  }, [setIsCanvasTransforming]);

  // Key bindings — derive refs that read from canvasRef at event time
  const canvasElementRef = useMemo(
    () => ({
      get current() {
        return canvasRef.current?.canvasElement ?? null;
      },
    }),
    [canvasRef],
  );

  const controlsRef = useMemo(
    () => ({
      get current() {
        return canvasRef.current;
      },
    }),
    [canvasRef],
  );

  // Subscribe to tool for the useCanvasKeyBindings hook
  const tool = useStore(store, (s) => s.tool);

  useCanvasKeyBindings({
    controlsRef,
    tool,
    canvasRef: canvasElementRef,
  });

  return (
    <>
      <InfiniteCanvas
        ref={canvasRef}
        onTransformStart={handleTransformStart}
        onTransformEnd={handleTransformEnd}
        onScaleChange={handleScaleChange}
        {...canvasProps}
      >
        {children}
      </InfiniteCanvas>
      <CanvasToolbar />
    </>
  );
});
