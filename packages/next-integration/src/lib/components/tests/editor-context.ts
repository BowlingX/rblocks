/**
 * Backward compatibility export for useEditorContext
 * This allows existing code to continue using useEditorContext
 * while using the new zustand store internally
 */

export type {
  DropPosition,
  DropTarget,
  ElementAtPointResult,
  HoveredElement,
  LayoutDirection,
  OverlayRect,
  RegisteredIframe,
} from './editor-store';
export { useEditorStore as useEditorContext } from './editor-store';
