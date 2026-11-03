import type { RichTextActivationChromeProps } from '@rblocks/core/cms'

import { LINK_MARK_NAME } from '@rblocks/core/tiptap/schema'
import {
  type ToolbarCommand as CoreToolbarCommand,
  runToolbarCommand,
  toolbarLayout,
  toolbarState,
} from '@rblocks/core/tiptap/toolbar-model'

import {
  CARET_STATE_MINOR,
  knowsMinor,
  type ProtocolVersion,
  type ToolbarCommand,
  type ToolbarLayoutEntry,
  type ToolbarState,
} from '#protocol'

import type { FieldEditor } from './richtext-store.js'

/** What a field's tools adapt to. */
export type ToolField = Pick<
  RichTextActivationChromeProps,
  'singleBlock' | 'features' | 'assets'
>

/** The tools a field offers in render order, as core's toolbar resolves them from the field and the editor's schema. */
export function toolLayout(
  editor: FieldEditor,
  field: ToolField,
): ToolbarLayoutEntry[] {
  return toolbarLayout(editor, field) as ToolbarLayoutEntry[]
}

type CaretState = Pick<ToolbarState, 'empty' | 'focused'>

/** What native learns of a field's caret. */
export type CaretReport = (editor: FieldEditor) => CaretState

function caretOf(editor: FieldEditor): CaretState {
  return { empty: editor.state.selection.empty, focused: editor.isFocused }
}

function noCaret(): CaretState {
  return {}
}

/** Reports whether the selection is a caret and the field has the focus to a peer that knows it, and nothing to an older one. */
export function caretReport(peer: ProtocolVersion): CaretReport {
  return knowsMinor(peer, CARET_STATE_MINOR) ? caretOf : noCaret
}

/** The state of every tool in `layout`, read from one snapshot of the editor, with what `caret` reports. */
export function toolState(
  editor: FieldEditor,
  layout: readonly ToolbarLayoutEntry[],
  caret: CaretReport,
): ToolbarState {
  return { ...(toolbarState(editor, layout) as ToolbarState), ...caret(editor) }
}

/** Runs a toolbar command on the editor's selection; false when nothing ran. */
export function runTool(editor: FieldEditor, command: ToolbarCommand) {
  return runToolbarCommand(editor, command as CoreToolbarCommand)
}

/** Grows a caret to the link around it, which the link editor then edits. */
export function selectLink(editor: FieldEditor) {
  if (!editor.state.selection.empty) return
  editor.chain().focus().extendMarkRange(LINK_MARK_NAME).run()
}

/** Calls `report` whenever the tool state may have changed; returns the stop. */
export function onToolStateChange(editor: FieldEditor, report: () => void) {
  const events = ['transaction', 'focus', 'blur'] as const
  for (const event of events) editor.on(event, report)
  return () => {
    for (const event of events) editor.off(event, report)
  }
}
