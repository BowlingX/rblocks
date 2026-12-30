'use client'

import type { ReactNode } from 'react'

import type * as Y from 'yjs'

import { type Editor, EditorContent } from '@tiptap/react'

import type { RichTextFieldMeta } from '#schema'

import { editorAttributes } from '#tiptap/editor-attributes.js'
import { useTiptapExtensions } from '#tiptap/extensions'
import { editorContentFrom } from '#tiptap/json.js'

import type { RichTextFieldRef } from './rich-text-activation.js'

import { useActivatedEditor } from './use-activated-editor.js'
import { useActiveFieldIsolation } from './use-active-field-isolation.js'

/** What the editor edits: a live fragment, or a stored value. */
type RichTextSource =
  | { fragment: Y.XmlFragment }
  | {
      /** A ProseMirror document; anything else starts empty. */
      value: unknown
      /** Runs after each edit; the editor's `getJSON()` reads the value. */
      onUpdate?: (editor: Editor) => void
    }

interface StandaloneRichTextEditorProps extends Pick<
  RichTextFieldRef,
  'singleBlock' | 'assets' | 'tables'
> {
  source: RichTextSource
  features?: RichTextFieldMeta['features']
  placeholder?: string | null
  /** The accessible name of the editor's textbox. */
  label?: string | undefined
  editable: boolean
  /** Focuses the editor at its end as it mounts editable, too. */
  focusOnMount?: boolean
  /** Rendered beside the editor, such as its chrome. */
  children?: (editor: Editor) => ReactNode
}

function contentOf(source: RichTextSource) {
  if ('fragment' in source) return {}
  const { value, onUpdate } = source
  return {
    content: editorContentFrom(value),
    onUpdate: ({ editor }: { editor: Editor }) => onUpdate?.(editor),
  }
}

/**
 * A rich-text field edited on its own, outside a rendered page, in the
 * editor's reset styles; a value edits with the extensions of the web's item
 * form and its own undo history. Another source needs a new editor, e.g.
 * through a `key`.
 */
export function StandaloneRichTextEditor({
  source,
  singleBlock,
  features,
  assets,
  tables,
  placeholder,
  label,
  editable,
  focusOnMount = false,
  children,
}: StandaloneRichTextEditorProps) {
  const extensions = useTiptapExtensions({
    fragment: 'fragment' in source ? source.fragment : undefined,
    singleBlock,
    features,
    assets,
    tables,
    placeholder,
  })
  const editorProps = {
    attributes: label
      ? { ...editorAttributes, 'aria-label': label }
      : editorAttributes,
  }
  const editor = useActivatedEditor(extensions, editorProps, editable, 'end', {
    focusOnMount,
    ...contentOf(source),
  })
  useActiveFieldIsolation(editor, editable)
  return (
    <>
      <EditorContent editor={editor} />
      {children?.(editor)}
    </>
  )
}
