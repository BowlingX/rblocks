import type { EditorCanvasStoreBundle } from './editor-canvas-store.js'

let activeBundle: EditorCanvasStoreBundle | null = null

export function getActiveEditorCanvasStore() {
  return activeBundle
}

export function registerActiveEditorCanvasStore(
  bundle: EditorCanvasStoreBundle,
) {
  activeBundle = bundle
  return () => {
    if (activeBundle === bundle) activeBundle = null
  }
}
