'use client'

import { useCallback, type ComponentProps, type RefObject } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'

import { EditorContent, type Editor } from '@tiptap/react'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextTablesMeta,
  SingleBlockConfig,
} from '#schema'

import { richtextMenuKeys, RichtextBubbleMenu } from '#tiptap/bubble-menu'
import { ContentControls } from '#tiptap/content-controls'
import { RemoteCaretFlags } from '#tiptap/extensions'
import { RichtextSlashMenu } from '#tiptap/slash'
import { FieldLabel } from '#ui/form/field'
import { fieldSurface } from '#ui/form/field-surface.js'

import styles from './richtext-field.module.css'
import { useRichTextFieldSetup } from './use-field-setup.js'

function RichTextFieldLabel({
  labelId,
  editor,
  schema,
  uiSchema,
}: {
  labelId: string
  editor: Editor | null
  schema: RJSFSchema
  uiSchema: { 'ui:title'?: string; 'ui:description'?: string } | undefined
}) {
  const title = schema.title ?? uiSchema?.['ui:title']
  const description = schema.description ?? uiSchema?.['ui:description']

  const handleLabelClick = useCallback(() => {
    editor?.commands.focus()
  }, [editor])

  if (!title) return null
  return (
    <FieldLabel
      id={labelId}
      helperText={description}
      onClick={handleLabelClick}
    >
      {title}
    </FieldLabel>
  )
}

/**
 * Custom field for richtext content, handling objects directly rather than
 * through the widget path. Collaborative mode (XmlFragment present) shows a
 * placeholder in formData; standalone mode carries the JSONContent object.
 * The proxy converts JSONContent to XmlFragments when stored.
 */
export function RichTextField<T = unknown, S extends RJSFSchema = RJSFSchema>({
  fieldPathId,
  formData,
  onChange,
  disabled,
  readonly,
  uiSchema,
  schema,
}: FieldProps<T, S>) {
  const {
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
  } = useRichTextFieldSetup<T, S>({
    fieldPathId,
    formData,
    onChange,
    disabled,
    readonly,
    uiSchema,
  })

  return (
    <div className={styles['fieldWrapper']} data-field-type="richtext">
      <RichTextFieldLabel
        labelId={labelId}
        editor={editor}
        schema={schema}
        uiSchema={uiSchema}
      />
      <div
        id={thisFieldTypeId}
        className={fieldSurface({ class: styles['container'] })}
        data-mode={mode}
      >
        <EditorContent editor={editor} />
        <RemoteCaretFlags editor={editor} portalContainer={portalContainer} />
        {editor && tables && !disabled && !readonly && (
          <ContentControls editor={editor} tables={tables} isClipped />
        )}
        <RichTextFieldMenus
          editor={editor}
          singleBlock={singleBlock}
          featuresConfig={featuresConfig}
          assets={assets}
          tables={tables}
          appendTo={bubbleMenuAppendTo}
          menuKeys={menuKeys}
          bubbleMenuRef={bubbleMenuRef}
          slashMenuRef={slashMenuRef}
        />
      </div>
    </div>
  )
}

interface RichTextFieldMenusProps {
  editor: Editor | null
  singleBlock: SingleBlockConfig | null
  featuresConfig: RichTextFieldMeta['features']
  assets: RichTextAssetsMeta | null
  tables: RichTextTablesMeta | null
  appendTo: ComponentProps<typeof RichtextBubbleMenu>['appendTo']
  menuKeys: ReturnType<typeof richtextMenuKeys>
  bubbleMenuRef: RefObject<HTMLDivElement | null>
  slashMenuRef: RefObject<HTMLDivElement | null>
}

function RichTextFieldMenus({
  editor,
  singleBlock,
  featuresConfig,
  assets,
  tables,
  appendTo,
  menuKeys,
  bubbleMenuRef,
  slashMenuRef,
}: RichTextFieldMenusProps) {
  return (
    <>
      <RichtextBubbleMenu
        ref={bubbleMenuRef}
        editor={editor}
        singleBlock={singleBlock}
        features={featuresConfig}
        assets={assets}
        appendTo={appendTo}
        pluginKey={menuKeys.bubble}
      />
      <RichtextSlashMenu
        ref={slashMenuRef}
        editor={editor}
        singleBlock={singleBlock}
        features={featuresConfig}
        assets={assets}
        tables={tables}
        appendTo={appendTo}
        pluginKey={menuKeys.slash}
      />
    </>
  )
}
