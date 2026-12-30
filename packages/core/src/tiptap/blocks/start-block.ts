import type { Editor } from '@tiptap/core'

import {
  runToolbarCommand,
  type ToolbarCommand,
} from '#tiptap/toolbar-model/toolbar-command.js'
import {
  activeList,
  innermostNode,
} from '#tiptap/toolbar-model/toolbar-state.js'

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
  if (kind === 'bulletList' || kind === 'orderedList') {
    return activeList(editor) === kind
  }
  return !kind.startsWith('heading') && editor.isActive(kind)
}

/** Takes the caret's line out of the lists it is in, or else out of its quote. */
function leaveNesting(editor: Editor) {
  const around = innermostNode(editor, [
    'bulletList',
    'orderedList',
    'blockquote',
  ])
  if (around === 'blockquote') {
    return runToolbarCommand(editor, { type: 'node', node: 'blockquote' })
  }
  const depth = () => editor.state.selection.$from.depth
  let before = Infinity
  while (activeList(editor) && depth() < before) {
    before = depth()
    runToolbarCommand(editor, { type: 'list', list: null })
  }
  return around !== null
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
  if (kind === 'paragraph' && leaveNesting(editor)) return true
  return isInside(editor, kind) || runToolbarCommand(editor, commandFor(kind))
}
