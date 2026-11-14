'use client'

import { type ComponentType, memo, useMemo } from 'react'

import type * as Y from 'yjs'

import { EditorContent } from '@tiptap/react'

import type { RichTextFieldMeta, RichTextNodeClasses } from '#schema'

import editorResetStyles from '#tiptap/editor-reset.module.css'
import { RemoteCaretFlags, useTiptapExtensions } from '#tiptap/extensions'

import type {
  RichTextActivationChromeProps,
  RichTextActivationFieldProps,
  RichTextActivationState,
  RichTextFieldRef,
} from './rich-text-activation.js'

import { isInsideSymbol, useRendererContext } from './context.js'
import { useActivatedEditor } from './use-activated-editor.js'
import { useActiveFieldIsolation } from './use-active-field-isolation.js'

interface RichTextFieldViewProps extends RichTextFieldRef {
  fragment: Y.XmlFragment
  nodeClasses?: RichTextNodeClasses | null
  features?: RichTextFieldMeta['features']
  /** The field's label, the accessible name of the editor's textbox. */
  label?: string | undefined
}

const wrapperStyleInactive = { display: 'contents' } as const
const wrapperStyleActive = {
  display: 'contents',
  pointerEvents: 'auto',
} as const
const editorAttributes = {
  class: editorResetStyles['editor']!,
  style: 'outline: none;',
}
const editorProps = { attributes: editorAttributes }

const READ_ONLY: RichTextActivationState = { active: false }

function ReadOnlyField({ children }: RichTextActivationFieldProps) {
  return children(READ_ONLY)
}

interface RichTextFieldEditorProps {
  field: RichTextFieldViewProps
  editable: boolean
  state: RichTextActivationState
  Chrome: ComponentType<RichTextActivationChromeProps> | undefined
}

function RichTextFieldEditor({
  field,
  editable,
  state,
  Chrome,
}: RichTextFieldEditorProps) {
  const {
    fragment,
    fieldPath,
    nodeClasses,
    singleBlock,
    features,
    assets,
    label,
  } = field
  const { doc } = useRendererContext()
  const labelledProps = useMemo(
    () =>
      label
        ? { attributes: { ...editorAttributes, 'aria-label': label } }
        : editorProps,
    [label],
  )
  const extensions = useTiptapExtensions({
    nodeClasses,
    singleBlock,
    fragment,
    features,
    assets,
    slashHint: state.slashHint,
  })
  const editor = useActivatedEditor(
    extensions,
    labelledProps,
    state.active,
    state.initialSelection,
    state.focusOnMount,
  )
  useActiveFieldIsolation(editor, state.active, state.onExit)

  return (
    <>
      <EditorContent
        data-richtext-field={editable ? fieldPath : undefined}
        editor={editor}
        style={state.active ? wrapperStyleActive : wrapperStyleInactive}
      />
      <RemoteCaretFlags editor={editor} />
      {state.active && editor && Chrome && (
        <Chrome
          editor={editor}
          doc={doc}
          nodeId={field.nodeId}
          fieldPath={fieldPath}
          singleBlock={singleBlock}
          features={features}
          assets={assets}
        />
      )}
    </>
  )
}

/** A rich-text field over its live Yjs fragment, editable in place while the renderer's `richTextActivation` reports it active. */
export const RichTextFieldView = memo(function RichTextFieldView(
  field: RichTextFieldViewProps,
) {
  const { symbolPath, richTextActivation } = useRendererContext()
  const editable = !isInsideSymbol(symbolPath)
  const Field = (editable && richTextActivation?.Field) || ReadOnlyField

  return (
    <Field
      nodeId={field.nodeId}
      fieldPath={field.fieldPath}
      singleBlock={field.singleBlock}
      assets={field.assets}
    >
      {(state) => (
        <RichTextFieldEditor
          field={field}
          editable={editable}
          state={state}
          Chrome={richTextActivation?.Chrome}
        />
      )}
    </Field>
  )
})
