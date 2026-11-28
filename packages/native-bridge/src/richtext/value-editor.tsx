'use client'

import { useCallback, useEffect } from 'react'

import { RichTextValueEditor } from '@rblocks/core/internal/cms/renderer/rich-text-value-editor.jsx'

import type { JsonObject, RichtextField } from '#protocol'

import { useBridge } from '#bridge'

import type { FieldEditor } from './richtext-store.js'
import type { ValueChanges } from './value-changes.js'
import type { ValueField } from './value-field.js'

import { type AttachEditor, useFieldSession } from './richtext-session.js'

/** A value `richtext.load` shows, with where its edits go. */
export interface ShownValue {
  seq: number
  /** The field as the richtext messages name it. */
  target: RichtextField
  value: JsonObject | null
  readOnly: boolean
  field: ValueField
  changes: ValueChanges
  /** Answers the load once the value shows or another replaced it. */
  answer: () => void
}

interface ValueEditorProps {
  shown: ShownValue
  /** Hands the surface the editor while the value can be edited. */
  attach: AttachEditor
}

function ValueSession({
  editor,
  shown: { target, field },
  attach,
}: {
  editor: FieldEditor
  shown: ShownValue
  attach: AttachEditor
}) {
  useFieldSession({ ...field, editor, field: target, attach })
  return null
}

/** Edits an item's richtext value, focused at its end while it can be edited, and records its edits. */
export function ValueEditor({ shown, attach }: ValueEditorProps) {
  const { readOnly } = useBridge().configure
  const editable = !shown.readOnly && !readOnly
  const { changes, field, answer } = shown
  const onUpdate = useCallback(
    (editor: FieldEditor) =>
      changes.changed(() => editor.getJSON() as JsonObject),
    [changes],
  )
  useEffect(() => answer(), [answer])
  return (
    <RichTextValueEditor
      value={shown.value}
      singleBlock={field.singleBlock}
      features={field.features}
      assets={field.assets}
      placeholder={field.placeholder}
      label={field.label}
      editable={editable}
      focusOnMount
      onUpdate={onUpdate}
    >
      {(editor) =>
        editable && (
          <ValueSession editor={editor} shown={shown} attach={attach} />
        )
      }
    </RichTextValueEditor>
  )
}
