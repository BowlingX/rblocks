'use client';

import { createContext, type ReactNode, use, useRef } from 'react';
import { useStore } from 'zustand';
import type {
  EditorCanvasStore,
  EditorCanvasStoreBundle,
} from './editor-canvas-store';
import { createEditorCanvasStore } from './editor-canvas-store';

const EditorCanvasContext = createContext<EditorCanvasStoreBundle | null>(null);

export function useEditorCanvasContext() {
  const ctx = use(EditorCanvasContext);
  if (!ctx) {
    throw new Error(
      'useEditorCanvasStore must be used within an EditorCanvasProvider',
    );
  }
  return ctx;
}

export function useEditorCanvasStore<T>(
  selector: (state: EditorCanvasStore) => T,
): T {
  const { store } = useEditorCanvasContext();
  return useStore(store, selector);
}

export function EditorCanvasProvider({ children }: { children: ReactNode }) {
  const bundleRef = useRef<EditorCanvasStoreBundle | null>(null);
  if (!bundleRef.current) {
    bundleRef.current = createEditorCanvasStore();
  }

  return (
    <EditorCanvasContext.Provider value={bundleRef.current}>
      {children}
    </EditorCanvasContext.Provider>
  );
}
