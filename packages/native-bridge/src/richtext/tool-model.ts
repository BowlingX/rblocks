import type { RichTextActivationChromeProps } from '@rblocks/core/cms'

import { LINK_MARK_NAME } from '@rblocks/core/tiptap/schema'
import {
  type ToolbarCommand as CoreToolbarCommand,
  runToolbarCommand,
  toolbarLayout,
  toolbarState,
} from '@rblocks/core/tiptap/toolbar-model'

import type {
  ToolbarCommand,
  ToolbarLayoutEntry,
  ToolbarState,
} from '#protocol'

import type { FieldEditor } from './richtext-store.js'

import { selectedAsset } from './asset-blocks.js'

/** What a field's tools adapt to. */
export type ToolField = Pick<
  RichTextActivationChromeProps,
  'singleBlock' | 'features' | 'assets' | 'tables'
>

/** The tools a field offers in render order, as core's toolbar resolves them from the field and the editor's schema. */
export function toolLayout(
  editor: FieldEditor,
  field: ToolField,
): ToolbarLayoutEntry[] {
  return toolbarLayout(editor, field) as ToolbarLayoutEntry[]
}

/** Whether the selection of a field is a caret and whether the field has the focus. */
export function caretOf(
  editor: FieldEditor,
): Pick<ToolbarState, 'empty' | 'focused'> {
  return { empty: editor.state.selection.empty, focused: editor.isFocused }
}

/** The state of every tool in `layout`, of the caret and of the asset block the selection is on, read from one snapshot of the editor. */
export function toolState(
  editor: FieldEditor,
  layout: readonly ToolbarLayoutEntry[],
): ToolbarState {
  const tools = toolbarState(editor, layout) as Omit<
    ToolbarState,
    'empty' | 'focused' | 'asset'
  >
  const asset = selectedAsset(editor)
  return { ...tools, ...caretOf(editor), ...(asset && { asset }) }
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
