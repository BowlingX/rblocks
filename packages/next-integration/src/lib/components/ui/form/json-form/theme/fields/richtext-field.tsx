'use client';

import type { FieldProps, RJSFSchema } from '@rjsf/utils';
import { type JSONContent, Node as TiptapNode } from '@tiptap/core';
import Collaboration from '@tiptap/extension-collaboration';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as Y from 'yjs';
import type { RichTextNodeClasses, SingleBlockConfig } from '@/lib/schema/cms';
import styles from '../widgets/richtext-widget.module.css';
import { useYjsFormContext } from '../yjs-form-context';

function createSingleBlockDocument(config: SingleBlockConfig) {
  const content = config.tag;
  return TiptapNode.create({
    name: 'doc',
    topNode: true,
    content,
  });
}

type EditorMode = 'collaborative' | 'standalone';

function buildExtensions(
  nodeClasses: RichTextNodeClasses | null,
  fragment: Y.XmlFragment | null,
  singleBlock: SingleBlockConfig | null,
  mode: EditorMode,
) {
  const headingConfig = nodeClasses?.heading
    ? { HTMLAttributes: { class: nodeClasses.heading } }
    : {};

  return [
    StarterKit.configure({
      // Enable undo/redo only in standalone mode
      undoRedo: mode === 'collaborative' ? false : {},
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
    ...(mode === 'collaborative' && fragment
      ? [Collaboration.configure({ fragment })]
      : []),
  ];
}

// =============================================================================
// FIELD PATH UTILITIES
// =============================================================================

function idToFieldPath(id: string): string {
  return id.replace(/^root_/, '').replace(/_/g, '.');
}

// =============================================================================
// RICHTEXT FIELD OPTIONS
// =============================================================================

interface RichTextFieldOptions {
  nodeClasses?: RichTextNodeClasses;
  singleBlock?: SingleBlockConfig;
}

// =============================================================================
// RICHTEXT FIELD COMPONENT
// =============================================================================

/**
 * RichTextField - Custom field component for richtext content.
 *
 * Unlike the widget version, this field handles objects directly:
 * - When XmlFragment exists: collaborative mode, formData shows placeholder
 * - When no fragment: standalone mode, formData contains JSONContent object
 *
 * The proxy handles converting JSONContent objects to XmlFragments when stored.
 */
export default function RichTextField<
  T = unknown,
  S extends RJSFSchema = RJSFSchema,
>({
  fieldPathId,
  formData,
  onChange,
  disabled,
  readonly,
  uiSchema,
  schema,
  registry,
}: FieldProps<T, S>) {
  const id = fieldPathId.$id;
  const fieldPath = idToFieldPath(id);
  const yjsContext = useYjsFormContext();

  // Extract options from uiSchema
  const options = (uiSchema?.['ui:options'] ?? {}) as RichTextFieldOptions;
  const nodeClasses = options.nodeClasses ?? null;
  const singleBlock = options.singleBlock ?? null;

  // Detect current fragment - check on every render to catch transitions
  // biome-ignore lint/correctness/useExhaustiveDependencies: If form data changes, we want to also check if there is a richtext fragment now available
  const currentFragment = useMemo(() => {
    const richText = yjsContext?.getRichText(fieldPath);
    return richText?.fragment ?? null;
  }, [yjsContext, fieldPath, formData]);

  // Track mode - starts based on initial fragment availability
  const [mode, setMode] = useState<EditorMode>(() =>
    currentFragment ? 'collaborative' : 'standalone',
  );

  // Track the fragment we're using
  const [fragment, setFragment] = useState<Y.XmlFragment | null>(
    currentFragment,
  );

  // Track focus state for restoration after mode transition
  const focusStateRef = useRef<{
    hadFocus: boolean;
    selectionAnchor: number;
  } | null>(null);

  // Store initial content for standalone mode (only captured once)
  const initialContentRef = useRef<JSONContent | null>(
    !currentFragment && isJSONContent(formData) ? formData : null,
  );

  // Reference to the current editor for focus tracking
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  // Detect transition from standalone to collaborative
  useEffect(() => {
    if (mode === 'standalone' && currentFragment) {
      // Capture focus state before transition
      const currentEditor = editorRef.current;
      if (currentEditor?.isFocused) {
        focusStateRef.current = {
          hadFocus: true,
          selectionAnchor: currentEditor.state.selection.anchor,
        };
      }
      setMode('collaborative');
      setFragment(currentFragment);
    }
  }, [mode, currentFragment]);

  // Build extensions based on mode - stable reference
  const extensions = useMemo(
    () => buildExtensions(nodeClasses, fragment, singleBlock, mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodeClasses, singleBlock, mode, fragment],
  );

  // Stable onUpdate handler
  const handleUpdate = useCallback(
    ({ editor: ed }: { editor: unknown }) => {
      if (mode !== 'standalone') return;
      const json = (ed as { getJSON: () => JSONContent }).getJSON();
      // In standalone mode, store the actual content as an object
      // Args: newValue, path (empty = this field), errorSchema, id
      onChange(json as T, fieldPathId.path, undefined, id);
    },
    [mode, id, onChange, fieldPathId],
  );

  // Create TipTap editor
  // Note: fragment is in deps to recreate editor when transitioning to collaborative
  const editor = useEditor(
    {
      extensions,
      content:
        mode === 'standalone'
          ? (initialContentRef.current ?? undefined)
          : undefined,
      immediatelyRender: false,
      editable: !disabled && !readonly,
      editorProps: {
        attributes: {
          class: styles.editor,
        },
      },
      onUpdate: mode === 'standalone' ? handleUpdate : undefined,
    },
    [extensions, disabled, readonly, fragment],
  );

  // Keep editor ref updated for focus tracking
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // Restore focus after mode transition
  useEffect(() => {
    if (!editor || !focusStateRef.current) return;

    const { hadFocus, selectionAnchor } = focusStateRef.current;
    focusStateRef.current = null;

    if (hadFocus) {
      // Use requestAnimationFrame to ensure editor is fully initialized
      requestAnimationFrame(() => {
        if (!editor.isDestroyed) {
          editor.commands.focus();
          // Try to restore selection position, clamped to valid range
          const maxPos = editor.state.doc.content.size;
          const safePos = Math.min(selectionAnchor, maxPos);
          if (safePos > 0) {
            editor.commands.setTextSelection(safePos);
          }
        }
      });
    }
  }, [editor]);

  // Cleanup editor on unmount
  useEffect(() => {
    return () => {
      editor?.destroy();
    };
  }, [editor]);

  // Get label from schema
  const { TitleFieldTemplate } = registry.templates;
  const title = schema.title ?? uiSchema?.['ui:title'];
  const description = schema.description ?? uiSchema?.['ui:description'];

  // Note: We don't require yjsContext for standalone mode.
  // When yjsContext is null, the field operates in standalone mode only,
  // which is still functional (just without collaborative editing support).

  return (
    <div className={styles.fieldWrapper}>
      {title && (
        <TitleFieldTemplate
          id={id}
          title={title}
          required={false}
          schema={schema}
          uiSchema={uiSchema}
          registry={registry}
        />
      )}
      {description && <p className={styles.description}>{description}</p>}
      <div
        className={styles.container}
        data-disabled={disabled || undefined}
        data-readonly={readonly || undefined}
        data-mode={mode}
      >
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

/**
 * Check if a value looks like ProseMirror JSONContent.
 */
function isJSONContent(value: unknown): value is JSONContent {
  if (value == null || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return obj.type === 'doc' && Array.isArray(obj.content);
}
