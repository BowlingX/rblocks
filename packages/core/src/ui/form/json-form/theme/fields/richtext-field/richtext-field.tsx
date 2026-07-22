'use client'

import { useCallback, type ComponentProps, type RefObject } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'

import { EditorContent, type Editor } from '@tiptap/react'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  SingleBlockConfig,
} from '#schema'

import { richtextMenuKeys, RichtextBubbleMenu } from '#tiptap/bubble-menu'
import { RemoteCaretFlags } from '#tiptap/extensions'
import { RichtextSlashMenu } from '#tiptap/slash'
import { FieldLabel } from '#ui/form/field'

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
 * RichTextField - Custom field component for richtext content.
 *
 * Unlike the widget version, this field handles objects directly:
 * - When XmlFragment exists: collaborative mode, formData shows placeholder
 * - When no fragment: standalone mode, formData contains JSONContent object
 *
 * The proxy handles converting JSONContent objects to XmlFragments when stored.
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

  // Note: We don't require yjsContext for standalone mode.
  // When yjsContext is null, the field operates in standalone mode only,
  // which is still functional (just without collaborative editing support).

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
        className={styles['container']}
        data-mode={mode}
      >
        <EditorContent editor={editor} />
        <RemoteCaretFlags editor={editor} portalContainer={portalContainer} />
        <RichTextFieldMenus
          editor={editor}
          singleBlock={singleBlock}
          featuresConfig={featuresConfig}
          assets={assets}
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
        assets={assets}
        appendTo={appendTo}
        pluginKey={menuKeys.slash}
      />
    </>
  )
}
