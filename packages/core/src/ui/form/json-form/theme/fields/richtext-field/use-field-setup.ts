'use client'

import { useMemo, useRef } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'
import type { Extensions } from '@tiptap/core'

import { useEditor, type Editor } from '@tiptap/react'
import { cx } from 'cva'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextTablesMeta,
  SingleBlockConfig,
} from '#schema'

import { richtextMenuKeys } from '#tiptap/bubble-menu'
import contentStyles from '#tiptap/editor-content.module.css'
import editorResetStyles from '#tiptap/editor-reset.module.css'
import { useAssetDragLabel, useTiptapExtensions } from '#tiptap/extensions'
import { editorContentFrom } from '#tiptap/json.js'
import { useSlashPlaceholder } from '#tiptap/slash'
import tableStyles from '#tiptap/table/tables.module.css'

import styles from './richtext-field.module.css'
import { useBubbleMenuAppendTo } from './use-bubble-menu-append-to.js'
import { useMenuBlurHide } from './use-menu-blur-hide.js'
import {
  type RichTextEditorMode,
  useFocusRestore,
  useRichTextMode,
  useStandaloneUpdate,
} from './use-richtext-mode.js'

interface RichTextFieldOptions {
  singleBlock?: SingleBlockConfig
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta
  tables?: RichTextTablesMeta
}

interface RichTextUiSchema {
  'ui:options'?: unknown
  'ui:placeholder'?: string
}

function fieldOptions(uiSchema: RichTextUiSchema | undefined) {
  const options = (uiSchema?.['ui:options'] ?? {}) as RichTextFieldOptions
  return {
    singleBlock: options.singleBlock ?? null,
    featuresConfig: options.features,
    assets: options.assets ?? null,
    tables: options.tables ?? null,
    placeholder: uiSchema?.['ui:placeholder'] ?? null,
  }
}

function editorConfigFor(params: {
  extensions: Extensions
  mode: RichTextEditorMode
  formData: unknown
  disabled: boolean | undefined
  readonly: boolean | undefined
  labelId: string
  onUpdate: (props: { editor: unknown }) => void
}) {
  const { extensions, mode, formData, disabled, readonly, labelId, onUpdate } =
    params
  return {
    extensions,
    content: mode === 'standalone' ? editorContentFrom(formData) : undefined,
    immediatelyRender: true,
    injectCSS: false,
    editable: !disabled && !readonly,
    editorProps: {
      attributes: {
        class: cx(
          styles['editor'],
          editorResetStyles['editor'],
          contentStyles['content'],
          tableStyles['tables'],
        ),
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
      },
    },
    onUpdate: mode === 'standalone' ? onUpdate : undefined,
  }
}

export function useRichTextFieldSetup<T, S extends RJSFSchema>(
  props: Pick<
    FieldProps<T, S>,
    'fieldPathId' | 'formData' | 'onChange' | 'disabled' | 'readonly'
  > & { uiSchema: RichTextUiSchema | undefined },
) {
  const { fieldPathId, formData, onChange, disabled, readonly, uiSchema } =
    props

  const id = fieldPathId.$id
  const thisFieldTypeId = `${id}_type`
  const labelId = `${thisFieldTypeId}_label`

  const { singleBlock, featuresConfig, assets, tables, placeholder } =
    fieldOptions(uiSchema)
  const { bubbleMenuAppendTo, portalContainer } = useBubbleMenuAppendTo()
  const menuKeys = useMemo(() => richtextMenuKeys(id), [id])

  const editorRef = useRef<Editor | null>(null)
  const { mode, fragment, focusStateRef } = useRichTextMode({
    formData,
    fieldPath: fieldPathId.path,
    editorRef,
  })

  const slashHint = useSlashPlaceholder(singleBlock)
  const extensions = useTiptapExtensions({
    singleBlock,
    features: featuresConfig,
    assets,
    tables,
    fragment: mode === 'collaborative' ? fragment : null,
    slashHint,
    placeholder,
  })

  const handleUpdate = useStandaloneUpdate<T, S>(mode, {
    onChange,
    fieldPathId,
  })

  // fragment is in deps: recreates the editor on transition to collaborative
  const editor = useEditor(
    editorConfigFor({
      extensions,
      mode,
      formData,
      disabled,
      readonly,
      labelId,
      onUpdate: handleUpdate,
    }),
    [extensions, disabled, readonly, fragment, id],
  )
  useAssetDragLabel(editor)

  const { bubbleMenuRef, slashMenuRef } = useMenuBlurHide(editor, menuKeys)
  useFocusRestore(editor, focusStateRef, editorRef)

  return {
    editor,
    mode,
    labelId,
    thisFieldTypeId,
    singleBlock,
    featuresConfig,
    assets,
    tables,
    bubbleMenuAppendTo,
    portalContainer,
    menuKeys,
    bubbleMenuRef,
    slashMenuRef,
  }
}
