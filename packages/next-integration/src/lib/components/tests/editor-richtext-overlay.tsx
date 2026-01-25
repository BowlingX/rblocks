'use client';

import { Node as TiptapNode } from '@tiptap/core';
import Collaboration from '@tiptap/extension-collaboration';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useId, useMemo, useRef } from 'react';
import type * as Y from 'yjs';
import { useShallow } from 'zustand/react/shallow';
import type { RichTextNodeClasses, SingleBlockConfig } from '@/lib/schema/cms';
import { useRichTextEditingStore } from './editor-richtext-store';
import { useRichtextStyleSync } from './editor-richtext-style-sync';
import { useEditorStore } from './editor-store';
import { getElementRect } from './editor-utils';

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

export function RichTextEditorOverlay() {
  const {
    isEditing,
    canvasPosition,
    dimensions,
    fragment,
    computedStyles,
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
      computedStyles: s.computedStyles,
      nodeClasses: s.nodeClasses,
      singleBlock: s.singleBlock,
      iframeId: s.iframeId,
      nodeId: s.nodeId,
      fieldPath: s.fieldPath,
    })),
  );

  const stopEditing = useRichTextEditingStore((s) => s.stopEditing);
  const iframes = useEditorStore((s) => s.iframes);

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

    // Use capture phase to catch the event before other handlers
    document.addEventListener('mousedown', handleClickOutside, true);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isEditing, handleClickOutside, handleKeyDown]);

  const updateDimensions = useRichTextEditingStore((s) => s.updateDimensions);

  // Hide original content in iframe while editing and observe for size changes
  useEffect(() => {
    if (!isEditing || !iframeId || !nodeId || !fieldPath) return;

    const iframe = iframes.get(iframeId);
    const iframeDoc = iframe?.iframeRef.current?.contentWindow?.document;
    if (!iframeDoc) return;

    const element = iframeDoc.querySelector(
      `[data-node-id="${nodeId}"] [data-richtext-field="${fieldPath}"]`,
    ) as HTMLElement | null;

    if (!element) return;

    const originalVisibility = element.style.visibility;
    element.style.visibility = 'hidden';

    // Calculate and update dimensions from children bounds
    const recalculateBounds = () => {
      const rect = getElementRect(element);
      if (rect.width > 0) {
        updateDimensions({ width: rect.width, height: rect.height });
      }
    };

    // MutationObserver to detect any DOM changes and recalculate bounds
    // We are regenerating the contents within the iframe on each keystroke currently
    // So we cannot just watch on resize events within, instead we react to DOM changes
    const mutationObserver = new MutationObserver(() => {
      recalculateBounds();
    });

    // Initial calculation
    recalculateBounds();

    mutationObserver.observe(element, {
      childList: true,
      subtree: true,
    });

    return () => {
      element.style.visibility = originalVisibility;
      mutationObserver.disconnect();
    };
  }, [isEditing, iframeId, nodeId, fieldPath, iframes, updateDimensions]);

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
        style={{
          position: 'absolute',
          left: canvasPosition.x,
          top: canvasPosition.y,
          width: dimensions.width,
          zIndex: 100,
          boxSizing: 'border-box',
          outline: '2px solid #3b82f6',
          outlineOffset: -1,
          background: 'transparent',
          // Apply copied styles from original element
          ...computedStyles,
        }}
        // Prevent clicks from propagating to canvas
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <EditorContent editor={editor} />
      </div>
    </>
  );
}
