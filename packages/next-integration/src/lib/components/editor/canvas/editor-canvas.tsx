'use client';

import {
  type ComponentProps,
  memo,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import {
  InfiniteCanvas,
  type InfiniteCanvasRef,
} from '@/lib/components/ui/canvas/infinite-canvas';
import { useEditorStore } from '../store';

// =============================================================================
// EditorCanvas Component
// =============================================================================

type EditorCanvasProps = Omit<
  ComponentProps<typeof InfiniteCanvas>,
  'onTransformStart' | 'onTransformEnd'
>;

/**
 * EditorCanvas wraps InfiniteCanvas and automatically integrates with the
 * editor store for transform state and content element ref tracking.
 *
 * This follows the composition pattern - keeping InfiniteCanvas generic
 * while providing a specialized wrapper for the editor context.
 */
export const EditorCanvas = memo(function EditorCanvas({
  children,
  ...canvasProps
}: EditorCanvasProps) {
  const canvasRef = useRef<InfiniteCanvasRef>(null);

  const setIsCanvasTransforming = useEditorStore(
    (s) => s.setIsCanvasTransforming,
  );
  const setTransformedElementRef = useEditorStore(
    (s) => s.setTransformedElementRef,
  );
  const setCanvasElement = useEditorStore((s) => s.setCanvasElement);

  // Register refs with the store on mount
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
  }, [setTransformedElementRef, setCanvasElement]);

  const handleTransformStart = useCallback(() => {
    setIsCanvasTransforming(true);
  }, [setIsCanvasTransforming]);

  const handleTransformEnd = useCallback(() => {
    setIsCanvasTransforming(false);
  }, [setIsCanvasTransforming]);

  return (
    <InfiniteCanvas
      ref={canvasRef}
      onTransformStart={handleTransformStart}
      onTransformEnd={handleTransformEnd}
      {...canvasProps}
    >
      {children}
    </InfiniteCanvas>
  );
});
