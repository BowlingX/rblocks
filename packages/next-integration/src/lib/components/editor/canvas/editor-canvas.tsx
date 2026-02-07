'use client';

import {
  type ComponentProps,
  memo,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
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
  'onTransformStart' | 'onTransformEnd' | 'ref'
> & {
  ref?: Ref<InfiniteCanvasRef>;
};

/**
 * EditorCanvas wraps InfiniteCanvas and automatically integrates with the
 * editor store for transform state and content element ref tracking.
 *
 * This follows the composition pattern - keeping InfiniteCanvas generic
 * while providing a specialized wrapper for the editor context.
 */
export const EditorCanvas = memo(function EditorCanvas({
  children,
  ref,
  ...canvasProps
}: EditorCanvasProps) {
  const internalRef = useRef<InfiniteCanvasRef>(null);

  const setIsCanvasTransforming = useEditorStore(
    (s) => s.setIsCanvasTransforming,
  );
  const setTransformedElementRef = useEditorStore(
    (s) => s.setTransformedElementRef,
  );
  const setCanvasElement = useEditorStore((s) => s.setCanvasElement);

  // Forward the internal ref to the parent
  useImperativeHandle(ref, () => internalRef.current as InfiniteCanvasRef, []);

  // Register refs with the store on mount
  useEffect(() => {
    setTransformedElementRef({
      get current() {
        return internalRef.current?.contentElement ?? null;
      },
    });
    setCanvasElement(internalRef.current?.canvasElement ?? null);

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
      ref={internalRef}
      onTransformStart={handleTransformStart}
      onTransformEnd={handleTransformEnd}
      {...canvasProps}
    >
      {children}
    </InfiniteCanvas>
  );
});
