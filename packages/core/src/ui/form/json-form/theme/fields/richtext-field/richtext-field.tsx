'use client'

import { useCallback, type ComponentProps, type RefObject } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'
import type { Editor } from '@tiptap/react'

import type { BlockField } from '#tiptap/blocks'

import {
  richtextMenuKeys,
  RichtextBubbleMenu,
  useMenusFollowScroll,
} from '#tiptap/bubble-menu'
import { ContentControls } from '#tiptap/content-controls'
import {
  EditorDialog,
  EditorPlace,
  OpenEditorButton,
  useExpandedEditor,
} from '#tiptap/editor-dialog'
import { RemoteCaretFlags } from '#tiptap/extensions'
import { RichtextSlashMenu } from '#tiptap/slash'
import { FieldLabel } from '#ui/form/field'
import { fieldSurface } from '#ui/form/field-surface.js'
import { inlineRow } from '#ui/shared/inline-row.js'

import styles from './richtext-field.module.css'
import { useRichTextFieldSetup } from './use-field-setup.js'

function RichTextFieldLabel({
  labelId,
  editor,
  title,
  description,
}: {
  labelId: string
  editor: Editor | null
  title: string | undefined
  description: string | undefined
}) {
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
  } = useRichTextFieldSetup<T, S>({
    fieldPathId,
    formData,
    onChange,
    disabled,
    readonly,
    uiSchema,
  })

  const isEditable = !disabled && !readonly
  const { isExpanded, picture, setExpanded, onCollapsed } = useExpandedEditor(
    editor,
    isEditable,
  )
  const expand = useCallback(() => setExpanded(true), [setExpanded])
  const title: string | undefined = schema.title ?? uiSchema?.['ui:title']
  const canEdit = !!editor && isEditable
  const isHere = !isExpanded
  const field = { singleBlock, features: featuresConfig, assets, tables }

  return (
    <div className={styles['fieldWrapper']} data-field-type="richtext">
      <div className={inlineRow({ spread: true })}>
        <RichTextFieldLabel
          labelId={labelId}
          editor={editor}
          title={title}
          description={schema.description ?? uiSchema?.['ui:description']}
        />
        {canEdit && !singleBlock && <OpenEditorButton onClick={expand} />}
      </div>
      <div
        id={thisFieldTypeId}
        className={fieldSurface({ class: styles['container'] })}
        data-mode={mode}
      >
        <EditorPlace editor={editor} isHere={isHere} picture={picture} />
        {isHere && (
          <RemoteCaretFlags editor={editor} portalContainer={portalContainer} />
        )}
        {canEdit && tables && isHere && (
          <ContentControls editor={editor} tables={tables} isClipped />
        )}
        {isHere && (
          <RichTextFieldMenus
            editor={editor}
            appendTo={bubbleMenuAppendTo}
            menuKeys={menuKeys}
            bubbleMenuRef={bubbleMenuRef}
            {...field}
          />
        )}
      </div>
      {canEdit && !singleBlock && (
        <EditorDialog
          editor={editor}
          title={title}
          isOpen={isExpanded}
          onOpenChange={setExpanded}
          onClosed={onCollapsed}
          picture={picture}
          pluginKey={`${menuKeys.slash}-dialog`}
          {...field}
        />
      )}
    </div>
  )
}

interface RichTextFieldMenusProps extends BlockField {
  editor: Editor | null
  appendTo: ComponentProps<typeof RichtextBubbleMenu>['appendTo']
  menuKeys: ReturnType<typeof richtextMenuKeys>
  bubbleMenuRef: RefObject<HTMLDivElement | null>
}

function RichTextFieldMenus({
  editor,
  appendTo,
  menuKeys,
  bubbleMenuRef,
  singleBlock,
  features,
  assets,
  tables,
}: RichTextFieldMenusProps) {
  useMenusFollowScroll(editor, menuKeys)
  return (
    <>
      <RichtextBubbleMenu
        ref={bubbleMenuRef}
        editor={editor}
        singleBlock={singleBlock}
        features={features}
        assets={assets}
        tables={tables}
        appendTo={appendTo}
        pluginKey={menuKeys.bubble}
      />
      <RichtextSlashMenu
        editor={editor}
        singleBlock={singleBlock}
        features={features}
        assets={assets}
        tables={tables}
        appendTo={appendTo}
        pluginKey={menuKeys.slash}
      />
    </>
  )
}
