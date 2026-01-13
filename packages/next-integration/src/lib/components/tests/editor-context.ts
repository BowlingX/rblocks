/**
 * Backward compatibility export for useEditorContext
 * This allows existing code to continue using useEditorContext
 * while using the new zustand store internally
 */

export { useEditorStore as useEditorContext } from './editor-store'
export type {
  OverlayRect,
  DropPosition,
  LayoutDirection,
  DropTarget,
  HoveredElement,
  RegisteredIframe,
  ElementAtPointResult,
} from './editor-store'
