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

interface RichTextValueEditorProps extends Pick<
  RichTextFieldRef,
  'singleBlock' | 'assets'
> {
  /** The stored value, a ProseMirror document; anything else starts empty. */
  value?: unknown
  /** The live fragment to edit in place of a value. */
  fragment?: Y.XmlFragment | null
  features?: RichTextFieldMeta['features']
  placeholder?: string | null
  /** The accessible name of the editor's textbox. */
  label?: string | undefined
  editable: boolean
  /** Focuses the editor at its end as it mounts editable, too. */
  focusOnMount?: boolean
  /** Runs after each edit; the editor's `getJSON()` reads the value. */
  onUpdate?: (editor: Editor) => void
  /** Rendered beside the editor, such as its chrome. */
  children?: (editor: Editor) => ReactNode
}

/**
 * A rich-text field edited on its own, outside a rendered page, in the
 * editor's reset styles: a live fragment, or a value with the extensions of
 * the web's item form and its own undo history. A new value needs a new
 * editor, e.g. through a `key`.
 */
export function RichTextValueEditor({
  value,
  fragment,
  singleBlock,
  features,
  assets,
  placeholder,
  label,
  editable,
  focusOnMount = false,
  onUpdate,
  children,
}: RichTextValueEditorProps) {
  const extensions = useTiptapExtensions({
    fragment,
    singleBlock,
    features,
    assets,
    placeholder,
  })
  const editorProps = {
    attributes: label
      ? { ...editorAttributes, 'aria-label': label }
      : editorAttributes,
  }
  const editor = useActivatedEditor(
    extensions,
    editorProps,
    editable,
    'end',
    focusOnMount,
    {
      content: fragment ? undefined : editorContentFrom(value),
      onUpdate: ({ editor: edited }) => onUpdate?.(edited),
    },
  )
  useActiveFieldIsolation(editor, editable)
  return (
    <>
      <EditorContent editor={editor} />
      {children?.(editor)}
    </>
  )
}
