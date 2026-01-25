'use client';

import type { FieldProps, RJSFSchema } from '@rjsf/utils';
import { type JSONContent, Node as TiptapNode } from '@tiptap/core';
import Collaboration from '@tiptap/extension-collaboration';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type * as Y from 'yjs';
import type { RichTextNodeClasses, SingleBlockConfig } from '@/lib/schema/cms';
import { isRichText } from '@/lib/yjs/proxy';
import styles from '../widgets/richtext-widget.module.css';
import { useYjsFormContext } from '../yjs-form-context';

// =============================================================================
// CUSTOM DOCUMENTS FOR SINGLE BLOCK MODE
// =============================================================================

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

  // Determine mode based on whether we have a fragment
  // IMPORTANT: Only compute once on mount to avoid editor recreation when formData changes
  const initialStateRef = useRef<{
    mode: EditorMode;
    fragment: Y.XmlFragment | null;
    initialContent: JSONContent | null;
  } | null>(null);

  if (initialStateRef.current === null) {
    // Try to get fragment from Y.js context
    if (yjsContext) {
      const result = yjsContext.getRichText(fieldPath);
      if (result?.type === 'fragment') {
        initialStateRef.current = {
          mode: 'collaborative',
          fragment: result.richText.fragment,
          initialContent: null,
        };
      }
    }

    // Check if formData is already a RichText (direct proxy access)
    if (!initialStateRef.current && isRichText(formData)) {
      initialStateRef.current = {
        mode: 'collaborative',
        fragment: (formData as unknown as { fragment: Y.XmlFragment }).fragment,
        initialContent: null,
      };
    }

    // No fragment - use standalone mode with formData as content
    if (!initialStateRef.current) {
      const content = isJSONContent(formData) ? formData : null;
      initialStateRef.current = {
        mode: 'standalone',
        fragment: null,
        initialContent: content,
      };
    }
  }

  const { mode, fragment, initialContent } = initialStateRef.current;

  // Build extensions based on mode - stable reference
  const extensions = useMemo(
    () => buildExtensions(nodeClasses, fragment, singleBlock, mode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodeClasses, singleBlock, mode, fragment],
  );

  // Stable onUpdate handler
  // Note: `id` is stable (field identity), so it's safe to capture directly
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
  const editor = useEditor(
    {
      extensions,
      content:
        mode === 'standalone' ? (initialContent ?? undefined) : undefined,
      immediatelyRender: false,
      editable: !disabled && !readonly,
      editorProps: {
        attributes: {
          class: styles.editor,
        },
      },
      onUpdate: mode === 'standalone' ? handleUpdate : undefined,
    },
    [extensions, disabled, readonly],
  );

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
