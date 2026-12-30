'use client'

import { useEffect, useMemo } from 'react'

import { StandaloneRichTextEditor } from '@rblocks/core/internal/cms/renderer/standalone-rich-text-editor.jsx'

import type { JsonObject, RichtextField } from '#protocol'

import { useBridge } from '#bridge'

import type { FieldEditor } from './richtext-store.js'
import type { ValueChanges } from './value-changes.js'
import type { RichtextFieldOptions } from './value-field.js'

import { ContentLayoutReporter } from './content-layout-reporter.js'
import { type AttachEditor, FieldSession } from './richtext-session.js'

/** A value `richtext.load` shows, with where its edits go. */
export interface ShownValue {
  seq: number
  /** The field as the richtext messages name it. */
  target: RichtextField
  value: JsonObject | null
  readOnly: boolean
  field: RichtextFieldOptions
  changes: ValueChanges
  /** Answers the load once the value shows or another replaced it. */
  answer: () => void
}

interface ValueEditorProps {
  shown: ShownValue
  /** Hands the surface the editor while the value can be edited. */
  attach: AttachEditor
}

/** Edits a richtext value, focused at its end while it can be edited, and records its edits. */
export function ValueEditor({ shown, attach }: ValueEditorProps) {
  const { readOnly } = useBridge().configure
  const editable = !shown.readOnly && !readOnly
  const { value, changes, target, field, answer } = shown
  const source = useMemo(
    () => ({
      value,
      onUpdate: (editor: FieldEditor) =>
        changes.changed(() => editor.getJSON() as JsonObject),
    }),
    [value, changes],
  )
  useEffect(() => answer(), [answer])
  return (
    <StandaloneRichTextEditor
      {...field}
      source={source}
      editable={editable}
      focusOnMount
    >
      {(editor) =>
        editable && (
          <>
            <FieldSession
              {...field}
              editor={editor}
              field={target}
              attach={attach}
            />
            <ContentLayoutReporter editor={editor} />
          </>
        )
      }
    </StandaloneRichTextEditor>
  )
}
