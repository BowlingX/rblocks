import type * as Y from 'yjs';
import { create } from 'zustand';
import type { RichTextNodeClasses, SingleBlockConfig } from '@/lib/schema/cms';

// =============================================================================
// STYLE EXTRACTION
// =============================================================================

const STYLE_PROPERTIES = [
  'fontFamily',
  'fontSize',
  'fontWeight',
  'fontStyle',
  'lineHeight',
  'letterSpacing',
  'textAlign',
  'color',
  'padding',
] as const;

export function extractComputedStyles(
  element: Element,
  doc: Document,
): Record<string, string> {
  const styles = doc.defaultView?.getComputedStyle(element);
  if (!styles) return {};

  const result: Record<string, string> = {};
  for (const prop of STYLE_PROPERTIES) {
    result[prop] = styles[prop];
  }
  return result;
}

// =============================================================================
// TYPES
// =============================================================================

export interface RichTextHoverState {
  iframeId: string | null;
  nodeId: string | null;
  fieldPath: string | null;
  rect: { top: number; left: number; width: number; height: number } | null;
}

export interface RichTextEditingState {
  // Hover state for richtext fields
  hoveredRichText: RichTextHoverState;

  // Editing state
  isEditing: boolean;
  iframeId: string | null;
  nodeId: string | null;
  fieldPath: string | null;
  // Position in CANVAS coordinates (not screen)
  canvasPosition: { x: number; y: number } | null;
  dimensions: { width: number; height: number } | null;
  fragment: Y.XmlFragment | null;
  // Styles copied from the target element
  computedStyles: Record<string, string> | null;
  // Class names for TipTap nodes
  nodeClasses: RichTextNodeClasses | null;
  // Single block configuration (null = multi-block allowed)
  singleBlock: SingleBlockConfig | null;
}

export interface RichTextEditingActions {
  setRichTextHovered: (hover: RichTextHoverState | null) => void;
  startEditing: (params: {
    iframeId: string;
    nodeId: string;
    fieldPath: string;
    canvasPosition: { x: number; y: number };
    dimensions: { width: number; height: number };
    fragment: Y.XmlFragment;
    computedStyles: Record<string, string>;
    nodeClasses?: RichTextNodeClasses;
    singleBlock?: SingleBlockConfig;
  }) => void;
  stopEditing: () => void;
  updatePosition: (
    pos: { x: number; y: number },
    dims: { width: number; height: number },
  ) => void;
  updateDimensions: (dims: Partial<{ width: number; height: number }>) => void;
}

// =============================================================================
// STORE
// =============================================================================

type RichTextEditingStore = RichTextEditingState & RichTextEditingActions;

const initialHoverState: RichTextHoverState = {
  iframeId: null,
  nodeId: null,
  fieldPath: null,
  rect: null,
};

const initialState: RichTextEditingState = {
  hoveredRichText: initialHoverState,
  isEditing: false,
  iframeId: null,
  nodeId: null,
  fieldPath: null,
  canvasPosition: null,
  dimensions: null,
  fragment: null,
  computedStyles: null,
  nodeClasses: null,
  singleBlock: null,
};

export const useRichTextEditingStore = create<RichTextEditingStore>((set) => ({
  ...initialState,

  setRichTextHovered: (hover) =>
    set({
      hoveredRichText: hover ?? initialHoverState,
    }),

  startEditing: (params) =>
    set({
      isEditing: true,
      iframeId: params.iframeId,
      nodeId: params.nodeId,
      fieldPath: params.fieldPath,
      canvasPosition: params.canvasPosition,
      dimensions: params.dimensions,
      fragment: params.fragment,
      computedStyles: params.computedStyles,
      nodeClasses: params.nodeClasses ?? null,
      singleBlock: params.singleBlock ?? null,
      // Clear hover when editing starts
      hoveredRichText: initialHoverState,
    }),

  stopEditing: () => set(initialState),

  updatePosition: (pos, dims) =>
    set({
      canvasPosition: pos,
      dimensions: dims,
    }),

  updateDimensions: (dims) =>
    set((state) => ({
      dimensions: state.dimensions
        ? { ...state.dimensions, ...dims }
        : { width: dims.width ?? 0, height: dims.height ?? 0 },
    })),
}));
