'use client';

import { type ReactNode, type RefObject, useEffect } from 'react';
import { useEditorStore } from './editor-store';

// =============================================================================
// EDITOR PROVIDER
// =============================================================================

interface EditorProviderProps {
  children: ReactNode;
  transformedElementRef: RefObject<HTMLElement | null>;
}

export function EditorProvider({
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
}
