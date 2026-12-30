import type { Editor } from '@tiptap/core'

import {
  runToolbarCommand,
  type ToolbarCommand,
} from '#tiptap/toolbar-model/toolbar-command.js'
import { activeList } from '#tiptap/toolbar-model/toolbar-state.js'

import { type BlockField, insertBlock, type TextKind } from './insert-block.js'

function commandFor(kind: TextKind): ToolbarCommand {
  switch (kind) {
    case 'paragraph':
      return { type: 'tag', tag: 'paragraph' }
    case 'heading1':
    case 'heading2':
    case 'heading3':
      return { type: 'tag', tag: `h${Number(kind.at(-1)) as 1 | 2 | 3}` }
    case 'bulletList':
    case 'orderedList':
      return { type: 'list', list: kind }
    default:
      return { type: 'node', node: kind }
  }
}

/** The caret's block already is one, so a toggle would take it away. */
function isInside(editor: Editor, kind: TextKind) {
  return !kind.startsWith('heading') && editor.isActive(kind)
}

/** What takes the caret's line out of a list or a quote. */
function wayOut(editor: Editor): ToolbarCommand | null {
  if (activeList(editor)) return { type: 'list', list: null }
  return editor.isActive('blockquote')
    ? { type: 'node', node: 'blockquote' }
    : null
}

/** Turns the caret's empty line into `kind`, also inside lists and table cells; beside text it adds a block after the selection's. */
export function startBlock(
  editor: Editor,
  field: BlockField,
  kind: TextKind,
): boolean {
  const { empty, $from } = editor.state.selection
  if (!empty || $from.parent.content.size > 0) {
    return insertBlock(editor, field, { kind })
  }
  const out = kind === 'paragraph' && wayOut(editor)
  if (out) return runToolbarCommand(editor, out)
  return isInside(editor, kind) || runToolbarCommand(editor, commandFor(kind))
}
