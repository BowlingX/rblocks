'use client';

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils';
import { Node as TiptapNode } from '@tiptap/core';
import Collaboration from '@tiptap/extension-collaboration';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type * as Y from 'yjs';
import type { RichTextNodeClasses, SingleBlockConfig } from '@/lib/schema/cms';
import { isRichText, type RichText } from '@/lib/yjs/proxy';
import { useYjsFormContext } from '../yjs-form-context';
import styles from './richtext-widget.module.css';

// =============================================================================
// CUSTOM DOCUMENTS FOR SINGLE BLOCK MODE
// =============================================================================

/**
 * Creates a document that only allows a single block.
 * - 'paragraph': allows one paragraph block
 * - 'heading': allows one heading block
 */
function createSingleBlockDocument(config: SingleBlockConfig) {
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
 */
function buildExtensions(
  nodeClasses: RichTextNodeClasses | null,
  fragment: Y.XmlFragment | null,
  singleBlock: SingleBlockConfig | null,
) {
  const headingConfig = nodeClasses?.heading
    ? { HTMLAttributes: { class: nodeClasses.heading } }
    : {};

  return [
    StarterKit.configure({
      undoRedo: false,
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
    ...(singleBlock ? [createSingleBlockDocument(singleBlock)] : []),
    ...(fragment ? [Collaboration.configure({ fragment })] : []),
  ];
}

// =============================================================================
// RICHTEXT WIDGET TYPES
// =============================================================================

interface RichTextWidgetOptions {
  nodeClasses?: RichTextNodeClasses;
  singleBlock?: SingleBlockConfig;
}

// =============================================================================
// FIELD PATH UTILITIES
// =============================================================================

/**
 * Convert RJSF id to field path.
 * RJSF uses underscore-separated IDs like "root_fieldName" or "root_nested_field"
 * We need to convert to dot-separated paths like "fieldName" or "nested.field"
 */
function idToFieldPath(id: string): string {
  // Remove "root_" prefix and convert remaining underscores to dots
  return id.replace(/^root_/, '').replace(/_/g, '.');
}

// =============================================================================
// RICHTEXT WIDGET
// =============================================================================

/**
 * RichTextWidget using TipTap with direct Y.XmlFragment binding.
 * This widget does NOT use onChange - it writes directly to the fragment
 * via TipTap's Collaboration extension for real-time multiplayer support.
 *
 * To use this widget, wrap your JSONForm with YjsFormProvider and pass
 * the Y.js proxy object as yjsProps.
 */
export default function RichTextWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  disabled,
  readonly,
  value,
  onBlur,
  onFocus,
  options,
}: WidgetProps<T, S, F>) {
  const editorRef = useRef<HTMLDivElement>(null);
  const yjsContext = useYjsFormContext();

  // Extract options from uiSchema
  const widgetOptions = options as RichTextWidgetOptions;
  const nodeClasses = widgetOptions.nodeClasses ?? null;
  const singleBlock = widgetOptions.singleBlock ?? null;

  // Get fragment from Y.js context or directly from value
  const fragment = useMemo(() => {
    // First try to get from Y.js context using field path
    if (yjsContext) {
      const fieldPath = idToFieldPath(id);
      const richText = yjsContext.getRichText(fieldPath);
      if (richText) {
        return richText.fragment;
      }
    }

    // Fallback: check if value is already a RichText instance
    // (happens when proxy is passed directly without toJSON)
    if (isRichText(value)) {
      return (value as RichText).fragment;
    }

    return null;
  }, [id, yjsContext, value]);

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
      editable: !disabled && !readonly,
      editorProps: {
        attributes: {
          class: styles.editor,
        },
      },
    },
    [extensions, disabled, readonly],
  );

  // Cleanup editor on unmount
  useEffect(() => {
    return () => {
      editor?.destroy();
    };
  }, [editor]);

  // Handle focus/blur events
  const handleFocus = useCallback(() => {
    onFocus(id, value);
  }, [id, onFocus, value]);

  const handleBlur = useCallback(() => {
    onBlur(id, value);
  }, [id, onBlur, value]);

  // If no valid RichText value, show placeholder message
  if (!fragment) {
    return (
      <div className={styles.container}>
        <div className={styles.placeholder}>
          RichText field requires Y.js context. Wrap your form with
          YjsFormProvider.
        </div>
      </div>
    );
  }

  return (
    <div
      ref={editorRef}
      className={styles.container}
      data-disabled={disabled || undefined}
      data-readonly={readonly || undefined}
    >
      <EditorContent
        editor={editor}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    </div>
  );
}
