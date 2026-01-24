'use client';

import Collaboration from '@tiptap/extension-collaboration';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useRichTextEditingStore } from './editor-richtext-store';
import { useEditorStore } from './editor-store';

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
      iframeId: s.iframeId,
      nodeId: s.nodeId,
      fieldPath: s.fieldPath,
    })),
  );

  const stopEditing = useRichTextEditingStore((s) => s.stopEditing);
  const iframes = useEditorStore((s) => s.iframes);

  const editorRef = useRef<HTMLDivElement>(null);

  // Create TipTap editor with Collaboration extension
  const editor = useEditor(
    {
      extensions: [
        StarterKit.configure({
          // Disable undo/redo - Yjs handles it
          undoRedo: false,
        }),
        ...(fragment
          ? [
              Collaboration.configure({
                fragment,
              }),
            ]
          : []),
      ],
      immediatelyRender: false,
      autofocus: 'end',
      editorProps: {
        attributes: {
          style: 'outline: none;',
        },
      },
    },
    [fragment],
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

  // Hide original content in iframe while editing
  useEffect(() => {
    if (!isEditing || !iframeId || !nodeId || !fieldPath) return;

    const iframe = iframes.get(iframeId);
    const iframeDoc = iframe?.iframeRef.current?.contentWindow?.document;
    if (!iframeDoc) return;

    const element = iframeDoc.querySelector(
      `[data-node-id="${nodeId}"] [data-richtext-field="${fieldPath}"]`,
    ) as HTMLElement | null;

    if (element) {
      const originalVisibility = element.style.visibility;
      element.style.visibility = 'hidden';

      return () => {
        element.style.visibility = originalVisibility;
      };
    }
  }, [isEditing, iframeId, nodeId, fieldPath, iframes]);

  if (!isEditing || !canvasPosition || !dimensions) return null;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Editor container needs to stop event propagation
    // biome-ignore lint/a11y/useKeyWithClickEvents: Keyboard events are handled by TipTap editor
    <div
      ref={editorRef}
      style={{
        position: 'absolute',
        left: canvasPosition.x,
        top: canvasPosition.y,
        width: dimensions.width,
        minHeight: dimensions.height,
        zIndex: 100,
        boxSizing: 'border-box',
        outline: '2px solid #3b82f6',
        outlineOffset: -1,
        background: 'white',
        // Apply copied styles from original element
        ...computedStyles,
      }}
      // Prevent clicks from propagating to canvas
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <EditorContent editor={editor} />
    </div>
  );
}
