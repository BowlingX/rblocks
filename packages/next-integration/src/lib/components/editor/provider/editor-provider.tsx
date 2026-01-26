'use client';

import { memo, type ReactNode, type RefObject, useEffect } from 'react';
import { useEditorStore } from '../store';

// =============================================================================
// EDITOR PROVIDER
// =============================================================================

interface EditorProviderProps {
  children: ReactNode;
  transformedElementRef: RefObject<HTMLElement | null>;
}

export const EditorProvider = memo(function EditorProvider({
  children,
  transformedElementRef,
}: EditorProviderProps) {
  const setTransformedElementRef = useEditorStore(
    (s) => s.setTransformedElementRef,
  );

  // Initialize the transformed element ref in the store
  useEffect(() => {
    setTransformedElementRef(transformedElementRef);
  }, [transformedElementRef, setTransformedElementRef]);

  return <>{children}</>;
});
