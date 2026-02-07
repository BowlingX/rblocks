'use client';

import {
  type ComponentProps,
  memo,
  useCallback,
  useEffect,
  useMemo,
} from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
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
  const {
    tool,
    spaceDragActive,
    zoom,
    setTool,
    zoomIn,
    zoomOut,
    zoomTo100,
    resetView,
    fitToContent,
  } = useEditorCanvasStore(
    useShallow((s) => ({
      tool: s.tool,
      spaceDragActive: s.spaceDragActive,
      zoom: s.zoom,
      setTool: s.setTool,
      zoomIn: s.zoomIn,
      zoomOut: s.zoomOut,
      zoomTo100: s.zoomTo100,
      resetView: s.resetView,
      fitToContent: s.fitToContent,
    })),
  );

  const visualTool = spaceDragActive ? 'hand' : tool;

  return (
    <FloatingBottomBar
      tool={visualTool}
      onToolChange={setTool}
      zoom={zoom}
      onZoomIn={zoomIn}
      onZoomOut={zoomOut}
      onZoomTo100={zoomTo100}
      onZoomToFit={fitToContent}
      onResetView={resetView}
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

  const {
    setIsCanvasTransforming,
    setTransformedElementRef,
    setCanvasElement,
  } = useEditorStore(
    useShallow((s) => ({
      setIsCanvasTransforming: s.setIsCanvasTransforming,
      setTransformedElementRef: s.setTransformedElementRef,
      setCanvasElement: s.setCanvasElement,
    })),
  );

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
  const { tool, setTool, setSpaceDragActive } = useStore(
    store,
    useShallow((s) => ({
      tool: s.tool,
      setTool: s.setTool,
      setSpaceDragActive: s.setSpaceDragActive,
    })),
  );

  useCanvasKeyBindings({
    controlsRef,
    tool,
    canvasRef: canvasElementRef,
    onSpaceHoldChange: setSpaceDragActive,
    onToolChange: setTool,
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
