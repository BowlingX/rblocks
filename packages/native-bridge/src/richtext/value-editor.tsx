'use client'

import { useCallback, useEffect, useMemo } from 'react'

import { RichTextValueEditor } from '@rblocks/core/internal/cms/renderer/rich-text-value-editor.jsx'

import type { JsonObject, RichtextField, ValueFieldRef } from '#protocol'

import { useBridge } from '#bridge'

import type { FieldAssets, FieldEditor } from './richtext-store.js'
import type { ValueChanges } from './value-changes.js'
import type { ValueField } from './value-field.js'

import { useFieldSession } from './richtext-session.js'

/** A value `richtext.load` shows, with where its edits go. */
export interface ShownValue {
  seq: number
  ref: ValueFieldRef
  value: JsonObject | null
  readOnly: boolean
  field: ValueField
  changes: ValueChanges
}

type Attach = (editor: FieldEditor, assets: FieldAssets) => () => void

interface ValueEditorProps {
  shown: ShownValue
  /** Hands the surface the editor while the value can be edited. */
  attach: Attach
  /** Runs once the value shows. */
  onShown: () => void
}

function ValueSession({
  editor,
  shown: { ref, field },
  attach,
}: {
  editor: FieldEditor
  shown: ShownValue
  attach: Attach
}) {
  const named = useMemo<RichtextField>(() => ({ kind: 'value', ...ref }), [ref])
  const { singleBlock, features, assets } = field
  useFieldSession({
    editor,
    field: named,
    attach,
    singleBlock,
    features,
    assets,
  })
  return null
}

/** Edits an item's richtext value, focused at its end while it can be edited, and records its edits. */
export function ValueEditor({ shown, attach, onShown }: ValueEditorProps) {
  const { readOnly } = useBridge().configure
  const editable = !shown.readOnly && !readOnly
  const { changes, field } = shown
  const onUpdate = useCallback(
    (editor: FieldEditor) =>
      changes.changed(() => editor.getJSON() as JsonObject),
    [changes],
  )
  useEffect(() => onShown(), [onShown])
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
