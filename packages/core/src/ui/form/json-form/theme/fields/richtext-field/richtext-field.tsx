'use client'

import { useCallback } from 'react'

import type { FieldProps, RJSFSchema } from '@rjsf/utils'
import type { Editor } from '@tiptap/react'

import { RichtextBubbleMenu, useMenusFollowScroll } from '#tiptap/bubble-menu'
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

interface RichTextFieldToolsProps {
  setup: ReturnType<typeof useRichTextFieldSetup>
  isEditable: boolean
}

/** What shows over the text while it is in the field. */
function RichTextFieldTools({
  setup: { editor, field, menuKeys, bubbleMenuRef, bubbleMenuAppendTo },
  isEditable,
}: RichTextFieldToolsProps) {
  useMenusFollowScroll(editor, menuKeys)
  return (
    <>
      {editor && isEditable && field.tables && (
        <ContentControls editor={editor} tables={field.tables} isClipped />
      )}
      {bubbleMenuAppendTo && (
        <>
          <RichtextBubbleMenu
            ref={bubbleMenuRef}
            editor={editor}
            appendTo={bubbleMenuAppendTo}
            pluginKey={menuKeys.bubble}
            {...field}
          />
          <RichtextSlashMenu
            editor={editor}
            appendTo={bubbleMenuAppendTo}
            pluginKey={menuKeys.slash}
            {...field}
          />
        </>
      )}
    </>
  )
}

/**
 * Custom field for richtext content, handling objects directly rather than
 * through the widget path. Collaborative mode (XmlFragment present) shows a
 * placeholder in formData; standalone mode carries the JSONContent object.
 * The proxy converts JSONContent to XmlFragments when stored.
 */
export function RichTextField<T = unknown, S extends RJSFSchema = RJSFSchema>(
  props: FieldProps<T, S>,
) {
  const { schema, uiSchema, disabled, readonly } = props
  const setup = useRichTextFieldSetup<T, S>({ ...props, uiSchema })
  const { editor, field, labelId } = setup
  const isEditable = !disabled && !readonly
  const { isExpanded, picture, setExpanded, onCollapsed } = useExpandedEditor(
    editor,
    isEditable,
  )
  const expand = useCallback(() => setExpanded(true), [setExpanded])
  const title: string | undefined = schema.title ?? uiSchema?.['ui:title']
  const canExpand = !!editor && isEditable && !field.singleBlock
  const isHere = !isExpanded

  return (
    <div className={styles['fieldWrapper']} data-field-type="richtext">
      <div className={inlineRow({ spread: true })}>
        <RichTextFieldLabel
          labelId={labelId}
          editor={editor}
          title={title}
          description={schema.description ?? uiSchema?.['ui:description']}
        />
        {canExpand && <OpenEditorButton onClick={expand} />}
      </div>
      <div
        id={setup.thisFieldTypeId}
        className={fieldSurface({ class: styles['container'] })}
        data-mode={setup.mode}
      >
        <div className={styles['scroller']}>
          <EditorPlace editor={editor} isHere={isHere} picture={picture} />
          {isHere && (
            <RichTextFieldTools setup={setup} isEditable={isEditable} />
          )}
        </div>
        {isHere && <RemoteCaretFlags editor={editor} isContained />}
      </div>
      {canExpand && (
        <EditorDialog
          editor={editor}
          title={title}
          isOpen={isExpanded}
          onOpenChange={setExpanded}
          onClosed={onCollapsed}
          picture={picture}
          {...field}
        />
      )}
    </div>
  )
}
