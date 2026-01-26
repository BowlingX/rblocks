'use client';

import { Node as TiptapNode } from '@tiptap/core';
import Collaboration from '@tiptap/extension-collaboration';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { memo, useCallback, useEffect, useId, useMemo, useRef } from 'react';
import type * as Y from 'yjs';
import { useShallow } from 'zustand/react/shallow';
import type { RichTextNodeClasses, SingleBlockConfig } from '@/lib/schema/cms';
import * as iframeLayoutObserver from '../iframe-observer';
import { useEditorStore } from '../store';
import { getElementRect, getScale } from '../utils';
import styles from './richtext-overlay.module.css';
import { useRichTextEditingStore } from './richtext-store';
import { useRichtextStyleSync } from './richtext-style-sync';

// =============================================================================
// CUSTOM DOCUMENTS FOR SINGLE BLOCK MODE
// =============================================================================

/**
 * Creates a document that only allows a single block.
 * - 'paragraph': allows one paragraph block
 * - 'heading': allows one heading block
 */
function createSingleBlockDocument(config: SingleBlockConfig) {
  // Use the specific block type as content expression
  const content = config.tag;
  return TiptapNode.create({
    name: 'doc',
    topNode: true,
    content,
  });
}

// =============================================================================
// EXTENSION BUILDER
// =============================================================================

/**
 * Builds TipTap extensions with optional CSS classes applied to nodes.
 * StarterKit.configure() allows passing HTMLAttributes to each extension.
 */
function buildExtensions(
  nodeClasses: RichTextNodeClasses | null,
  fragment: Y.XmlFragment | null,
  singleBlock: SingleBlockConfig | null,
) {
  // Configure heading
  const headingConfig = nodeClasses?.heading
    ? { HTMLAttributes: { class: nodeClasses.heading } }
    : {};

  return [
    StarterKit.configure({
      undoRedo: false,
      // Use custom document for single block mode
      document: singleBlock ? false : undefined,
      paragraph: nodeClasses?.paragraph
        ? { HTMLAttributes: { class: nodeClasses.paragraph } }
        : {},
      heading: headingConfig,
      bulletList: nodeClasses?.bulletList
        ? { HTMLAttributes: { class: nodeClasses.bulletList } }
        : {},
      orderedList: nodeClasses?.orderedList
        ? { HTMLAttributes: { class: nodeClasses.orderedList } }
        : {},
      listItem: nodeClasses?.listItem
        ? { HTMLAttributes: { class: nodeClasses.listItem } }
        : {},
      blockquote: nodeClasses?.blockquote
        ? { HTMLAttributes: { class: nodeClasses.blockquote } }
        : {},
      codeBlock: nodeClasses?.codeBlock
        ? { HTMLAttributes: { class: nodeClasses.codeBlock } }
        : {},
      hardBreak: nodeClasses?.hardBreak
        ? { HTMLAttributes: { class: nodeClasses.hardBreak } }
        : {},
    }),
    // Add single block document if enabled
    ...(singleBlock ? [createSingleBlockDocument(singleBlock)] : []),
    // Add collaboration extension if fragment is provided
    ...(fragment ? [Collaboration.configure({ fragment })] : []),
  ];
}

// =============================================================================
// RICHTEXT EDITOR OVERLAY
// =============================================================================

export const RichTextEditorOverlay = memo(function RichTextEditorOverlay() {
  const {
    isEditing,
    canvasPosition,
    dimensions,
    fragment,
    nodeClasses,
    singleBlock,
    iframeId,
    nodeId,
    fieldPath,
  } = useRichTextEditingStore(
    useShallow((s) => ({
      isEditing: s.isEditing,
      canvasPosition: s.canvasPosition,
      dimensions: s.dimensions,
      fragment: s.fragment,
      nodeClasses: s.nodeClasses,
      singleBlock: s.singleBlock,
      iframeId: s.iframeId,
      nodeId: s.nodeId,
      fieldPath: s.fieldPath,
    })),
  );

  const stopEditing = useRichTextEditingStore((s) => s.stopEditing);
  const updatePosition = useRichTextEditingStore((s) => s.updatePosition);
  const iframes = useEditorStore((s) => s.iframes);
  const transformedElementRef = useEditorStore((s) => s.transformedElementRef);

  const editorRef = useRef<HTMLDivElement>(null);

  // Generate a unique ID for this editor instance (for CSS scoping)
  const editorId = useId();

  // Sync styles from source richtext element
  const syncedStyles = useRichtextStyleSync(
    iframeId,
    nodeId,
    fieldPath,
    isEditing,
    editorId,
    iframes,
  );

  // Build extensions with node classes and single block mode
  const extensions = useMemo(
    () => buildExtensions(nodeClasses, fragment, singleBlock),
    [nodeClasses, fragment, singleBlock],
  );

  // Create TipTap editor with configured extensions
  const editor = useEditor(
    {
      extensions,
      immediatelyRender: false,
      autofocus: 'end',
      editorProps: {
        attributes: {
          class: styles.editor,
          style: 'outline: none;',
        },
      },
    },
    [extensions],
  );

  // Cleanup editor on unmount
  useEffect(() => {
    return () => {
      editor?.destroy();
    };
  }, [editor]);

  // Handle click outside
  const handleClickOutside = useCallback(
    (e: MouseEvent) => {
      if (editorRef.current && !editorRef.current.contains(e.target as Node)) {
        stopEditing();
      }
    },
    [stopEditing],
  );

  // Handle Escape key
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopEditing();
      }
    },
    [stopEditing],
  );

  // Add/remove event listeners
  useEffect(() => {
    if (!isEditing) return;

    const controller = new AbortController();
    const signal = controller.signal;

    // Use capture phase to catch the event before other handlers
    document.addEventListener('mousedown', handleClickOutside, {
      capture: true,
      signal,
    });
    document.addEventListener('keydown', handleKeyDown, { signal });

    return () => {
      controller.abort();
    };
  }, [isEditing, handleClickOutside, handleKeyDown]);

  // Hide original content in iframe while editing and subscribe to layout
  // observer for position + dimension recalculation
  useEffect(() => {
    if (!isEditing || !iframeId || !nodeId || !fieldPath) return;

    const iframe = iframes.get(iframeId);
    const iframeEl = iframe?.iframeRef.current;
    const iframeDoc = iframeEl?.contentWindow?.document;
    if (!iframeDoc || !iframeEl) return;

    const selector = `[data-node-id="${nodeId}"] [data-richtext-field="${fieldPath}"]`;
    const element = iframeDoc.querySelector(selector) as HTMLElement | null;

    if (!element) return;

    const originalVisibility = element.style.visibility;
    element.style.visibility = 'hidden';

    // Recalculate both canvas position and dimensions
    const recalculate = () => {
      const el = iframeDoc.querySelector(selector);
      if (!el) {
        // Node was removed (e.g. by a collaborator) — exit editing
        stopEditing();
        return;
      }

      const localRect = getElementRect(el);
      if (localRect.width <= 0) return;

      // Calculate margin offset from first child (same logic as handleDoubleClick)
      let marginOffset = { top: 0, left: 0 };
      const iframeWin = iframeEl.contentWindow;
      const firstChild = el.firstElementChild;
      if (firstChild && iframeWin) {
        const computed = iframeWin.getComputedStyle(firstChild);
        marginOffset = {
          top: Number.parseFloat(computed.marginTop) || 0,
          left: Number.parseFloat(computed.marginLeft) || 0,
        };
      }

      // Convert to canvas coordinates
      if (!transformedElementRef) return;
      const canvasRect = transformedElementRef.current?.getBoundingClientRect();
      const iframeRect = iframeEl.getBoundingClientRect();
      if (!canvasRect) return;

      const scale = getScale(transformedElementRef);
      const canvasX =
        (iframeRect.left - canvasRect.left) / scale +
        localRect.left -
        marginOffset.left;
      const canvasY =
        (iframeRect.top - canvasRect.top) / scale +
        localRect.top -
        marginOffset.top;

      updatePosition(
        { x: canvasX, y: canvasY },
        { width: localRect.width, height: localRect.height },
      );
    };

    // Initial calculation
    recalculate();

    // Subscribe to centralized layout observer for position changes when
    // other content in the iframe shifts (e.g. collaborator edits above)
    iframeLayoutObserver.subscribe(iframeId, recalculate);

    // MutationObserver on the richtext element for dimension changes from
    // CRDT-synced DOM regeneration (content is rebuilt on each keystroke,
    // which may not change the body size)
    const mutationObserver = new MutationObserver(() => {
      recalculate();
    });
    mutationObserver.observe(element, { childList: true, subtree: true });

    return () => {
      element.style.visibility = originalVisibility;
      iframeLayoutObserver.unsubscribe(iframeId, recalculate);
      mutationObserver.disconnect();
    };
  }, [
    isEditing,
    iframeId,
    nodeId,
    fieldPath,
    iframes,
    transformedElementRef,
    updatePosition,
    stopEditing,
  ]);

  if (!isEditing || !canvasPosition || !dimensions) return null;

  return (
    <>
      {/* Inject synced styles from source richtext element */}
      {syncedStyles && <style>{syncedStyles}</style>}

      {/* biome-ignore lint/a11y/noStaticElementInteractions: Editor container needs to stop event propagation */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Keyboard events are handled by TipTap editor */}
      <div
        ref={editorRef}
        id={editorId}
        className={styles.root}
        style={{
          left: canvasPosition.x,
          top: canvasPosition.y,
          width: dimensions.width,
        }}
        // Prevent clicks from propagating to canvas
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <EditorContent editor={editor} />
      </div>
    </>
  );
});
