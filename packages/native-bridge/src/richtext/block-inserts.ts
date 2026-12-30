import { insertBlock } from '@rblocks/core/internal/tiptap/blocks/index.js'
import {
  cellColors,
  previewColumn,
  runTableCommand,
} from '@rblocks/core/internal/tiptap/table/index.js'

import type { NativeMessages, PayloadOutput } from '#protocol'

import { resolveColors } from '#inspector/colors.js'

import type { FieldEditor } from './richtext-store.js'
import type { ToolField } from './tool-model.js'

import { blockIndex } from './block-ids.js'

type InsertRequest = PayloadOutput<NativeMessages, 'richtext.insertBlock'>
type TableRequest = PayloadOutput<NativeMessages, 'richtext.table'>
type PreviewRequest = PayloadOutput<NativeMessages, 'richtext.previewColumn'>

/** With how each draws where the field is. */
export function cellColorsOf(editor: FieldEditor, { tables }: ToolField) {
  const colors = cellColors(tables)
  if (colors.length === 0) return []
  const swatches = resolveColors(
    colors.map(({ value, swatch }) => swatch ?? value),
    editor.view.dom.parentElement ?? undefined,
  )
  return colors.map(({ label, value }, index) => ({
    label,
    value,
    swatch: swatches[index] ?? null,
  }))
}

function focused(editor: FieldEditor, ran: boolean) {
  if (ran) editor.view.focus()
  return ran
}

function indexAt(editor: FieldEditor, at: InsertRequest['at']) {
  const beside = at ? blockIndex(editor, at.beside) : undefined
  return beside === undefined ? undefined : beside + (at?.isAfter ? 1 : 0)
}

/** Focuses the field; false when it does not take the block. */
export function addBlock(
  editor: FieldEditor,
  field: ToolField,
  { at, block }: InsertRequest,
) {
  return focused(editor, insertBlock(editor, field, block, indexAt(editor, at)))
}

/** Focuses the field; false when the table refuses the command or is gone. */
export function runTable(
  editor: FieldEditor,
  { table, command }: TableRequest,
) {
  const index = table === null ? undefined : blockIndex(editor, table)
  if (table !== null && index === undefined) return false
  return focused(editor, runTableCommand(editor, command, index))
}

/** Leaves the focus alone. */
export function previewResize(
  editor: FieldEditor,
  { table, resize }: PreviewRequest,
) {
  const index = blockIndex(editor, table)
  return index !== undefined && previewColumn(editor, index, resize)
}
