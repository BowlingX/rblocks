'use client'

import { type ComponentType, memo } from 'react'

import type * as Y from 'yjs'

import { EditorContent } from '@tiptap/react'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextNodeClasses,
  SingleBlockConfig,
} from '#schema'

import editorResetStyles from '#tiptap/editor-reset.module.css'
import { RemoteCaretFlags, useTiptapExtensions } from '#tiptap/extensions'

import type {
  RichTextActivationChromeProps,
  RichTextActivationFieldProps,
  RichTextActivationState,
} from './rich-text-activation.js'

import { isInsideSymbol, useRendererContext } from './context.js'
import { useActivatedEditor } from './use-activated-editor.js'

interface RichTextFieldViewProps {
  fragment: Y.XmlFragment
  fieldPath: string
  nodeId: string
  nodeClasses?: RichTextNodeClasses | null
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
}

const wrapperStyleInactive = { display: 'contents' } as const
const wrapperStyleActive = {
  display: 'contents',
  pointerEvents: 'auto',
} as const
const editorProps = {
  attributes: {
    class: editorResetStyles['editor']!,
    style: 'outline: none;',
  },
}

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
  const { fragment, fieldPath, nodeClasses, singleBlock, features, assets } =
    field
  const extensions = useTiptapExtensions({
    nodeClasses,
    singleBlock,
    fragment,
    features,
    assets,
    slashHint: state.slashHint,
  })
  const editor = useActivatedEditor(extensions, editorProps, state.active)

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
