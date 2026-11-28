'use client'

import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'

import { type Editor, EditorContent, useEditor } from '@tiptap/react'

import type { RichTextFieldMeta } from '#schema'

import { editorAttributes } from '#tiptap/editor-attributes.js'
import { useTiptapExtensions } from '#tiptap/extensions'
import { editorContentFrom } from '#tiptap/json.js'

import type { RichTextFieldRef } from './rich-text-activation.js'

import { focusSoon } from './use-activated-editor.js'

interface RichTextValueEditorProps extends Pick<
  RichTextFieldRef,
  'singleBlock' | 'assets'
> {
  /** The stored value, a ProseMirror document; anything else starts empty. */
  value: unknown
  features?: RichTextFieldMeta['features']
  placeholder?: string | null
  /** The accessible name of the editor's textbox. */
  label?: string | undefined
  editable: boolean
  /** Focuses the editor at its end as it mounts editable. */
  focusOnMount?: boolean
  /** Runs after each edit; the editor's `getJSON()` reads the value. */
  onUpdate: (editor: Editor) => void
  /** Rendered beside the editor, such as its chrome. */
  children?: (editor: Editor) => ReactNode
}

/**
 * A rich-text value edited on its own, without a document: the extensions of
 * the web's item form, with its own undo history, in the editor's reset
 * styles. A new value needs a new editor, e.g. through a `key`.
 */
export function RichTextValueEditor({
  value,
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
  const updateRef = useRef(onUpdate)
  useLayoutEffect(() => {
    updateRef.current = onUpdate
  })
  const extensions = useTiptapExtensions({
    singleBlock,
    features,
    assets,
    placeholder,
  })
  const editor = useEditor(
    {
      extensions,
      content: editorContentFrom(value),
      editable,
      immediatelyRender: true,
      injectCSS: false,
      editorProps: {
        attributes: label
          ? { ...editorAttributes, 'aria-label': label }
          : editorAttributes,
      },
      onUpdate: ({ editor: edited }) => updateRef.current(edited),
    },
    [extensions],
  )
  const focusesRef = useRef(focusOnMount && editable)
  useEffect(() => {
    if (focusesRef.current) focusSoon(editor, 'end')
    focusesRef.current = false
  }, [editor])
  useEffect(() => {
    if (editor.isEditable !== editable) editor.setEditable(editable)
  }, [editor, editable])
  return (
    <>
      <EditorContent editor={editor} />
      {children?.(editor)}
    </>
  )
}
