'use client'

import { useEffect, useMemo, useRef } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'
import type { Extensions, JSONContent } from '@tiptap/core'

import { useEditor, type Editor } from '@tiptap/react'
import { cx } from 'cva'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  SingleBlockConfig,
} from '#schema'

import { richtextMenuKeys } from '#tiptap/bubble-menu'
import editorResetStyles from '#tiptap/editor-reset.module.css'
import { useTiptapExtensions } from '#tiptap/extensions'
import { useSlashPlaceholder } from '#tiptap/slash'
import { useFormPopupElement } from '#ui/popover'
import { usePortalContainer } from '#ui/theme'
import { isProseMirrorJson } from '#yjs'

import styles from './richtext-field.module.css'
import { useMenuBlurHide } from './use-menu-blur-hide.js'
import {
  type RichTextEditorMode,
  useFocusRestore,
  useRichTextMode,
  useStandaloneUpdate,
} from './use-richtext-mode.js'

function idToFieldPath(id: string) {
  return id.replace(/^root_/u, '').replaceAll('_', '.')
}

interface RichTextFieldOptions {
  singleBlock?: SingleBlockConfig
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta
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
}): Parameters<typeof useEditor>[0] {
  const { extensions, mode, formData, disabled, readonly, labelId, onUpdate } =
    params
  return {
    extensions,
    content:
      mode === 'standalone' && isProseMirrorJson(formData)
        ? (formData as JSONContent)
        : undefined,
    immediatelyRender: true,
    injectCSS: false,
    editable: !disabled && !readonly,
    editorProps: {
      attributes: {
        class: cx(styles['editor'], editorResetStyles['editor']),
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
  const fieldPath = idToFieldPath(id)
  const thisFieldTypeId = `${id}_type`
  const labelId = `${thisFieldTypeId}_label`

  const { singleBlock, featuresConfig, assets, placeholder } =
    fieldOptions(uiSchema)
  const portalContainer = usePortalContainer()
  // When the field is rendered inside a form popover popup, append the
  // bubble menu to the popup itself so a click on the toolbar isn't treated
  // as an outside-press by Base UI's dismiss logic. Resolved through a
  // stable function at show() time: with `immediatelyRender` the menus mount
  // before the popup element registers, and the BubbleMenu plugin swallows
  // the first appendTo update after registration.
  const formPopupElement = useFormPopupElement()
  const formPopupElementRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    formPopupElementRef.current = formPopupElement
  }, [formPopupElement])
  const bubbleMenuAppendTo = useMemo(
    () =>
      portalContainer
        ? () => formPopupElementRef.current ?? portalContainer
        : null,
    [portalContainer],
  )
  const menuKeys = useMemo(() => richtextMenuKeys(id), [id])

  const editorRef = useRef<Editor | null>(null)
  const { mode, fragment, focusStateRef } = useRichTextMode({
    formData,
    fieldPath,
    editorRef,
  })

  const slashHint = useSlashPlaceholder({ singleBlock, assets })
  const extensions = useTiptapExtensions({
    singleBlock,
    features: featuresConfig,
    assets,
    fragment: mode === 'collaborative' ? fragment : null,
    slashHint,
    placeholder,
  })

  const handleUpdate = useStandaloneUpdate<T, S>(mode, {
    onChange,
    fieldPathId,
  })

  // Note: fragment is in deps to recreate editor when transitioning to collaborative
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
    bubbleMenuAppendTo,
    portalContainer,
    menuKeys,
    bubbleMenuRef,
    slashMenuRef,
  }
}
