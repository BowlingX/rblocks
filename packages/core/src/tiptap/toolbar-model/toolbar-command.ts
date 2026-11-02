import type { Editor } from '@tiptap/core'
import type { Transaction } from '@tiptap/pm/state'

import * as z from 'zod'

import { LINK_EDIT_META, setLinkMark } from '#tiptap/extensions/link-mark.js'
import { linkMarkAttrsSchema } from '#tiptap/schema'
import {
  ALIGN_ITEMS,
  LIST_ITEMS,
} from '#tiptap/toolbar/capabilities/resolve.js'

import { liveEditor } from './live-editor.js'
import { activeList } from './toolbar-state.js'
import {
  ALIGNMENTS,
  ALL_TAGS,
  headingLevelOf,
  LIST_TOGGLES,
  NODE_TOGGLES,
  type TagValue,
  TOGGLE_MARKS,
  TOGGLE_NODES,
} from './tools.js'

/** Everything `runToolbarCommand` runs; a `list` of null lifts the selection out of the active list. */
export const toolbarCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('mark'), mark: z.enum(TOGGLE_MARKS) }),
  z.object({ type: z.literal('node'), node: z.enum(TOGGLE_NODES) }),
  z.object({ type: z.literal('list'), list: z.enum(LIST_ITEMS).nullable() }),
  z.object({ type: z.literal('align'), align: z.enum(ALIGN_ITEMS) }),
  z.object({ type: z.literal('tag'), tag: z.enum(ALL_TAGS) }),
  z.object({ type: z.literal('link'), value: linkMarkAttrsSchema }),
  z.object({ type: z.literal('unlink') }),
  z.object({ type: z.literal('undo') }),
  z.object({ type: z.literal('redo') }),
])

export type ToolbarCommand = z.infer<typeof toolbarCommandSchema>

type CommandOf<T extends ToolbarCommand['type']> = Extract<
  ToolbarCommand,
  { type: T }
>

type ChainCommand =
  | (typeof NODE_TOGGLES)[keyof typeof NODE_TOGGLES]
  | (typeof LIST_TOGGLES)[keyof typeof LIST_TOGGLES]
  | 'undo'
  | 'redo'

function runCommand(editor: Editor, command: ChainCommand) {
  return command in editor.can() && editor.chain().focus()[command]().run()
}

function setTag(editor: Editor, tag: TagValue) {
  const level = headingLevelOf(tag)
  const chain = editor.chain().focus()
  return (level ? chain.setHeading({ level }) : chain.setParagraph()).run()
}

function toggleList(editor: Editor, list: CommandOf<'list'>['list']) {
  const target = list ?? activeList(editor)
  return target ? runCommand(editor, LIST_TOGGLES[target]) : false
}

const RUNNERS: {
  readonly [T in ToolbarCommand['type']]: (
    editor: Editor,
    command: CommandOf<T>,
  ) => boolean
} = {
  mark: (editor, { mark }) => editor.chain().focus().toggleMark(mark).run(),
  node: (editor, { node }) => runCommand(editor, NODE_TOGGLES[node]),
  list: (editor, { list }) => toggleList(editor, list),
  align: (editor, { align }) =>
    editor.chain().focus().setTextAlign(ALIGNMENTS[align]).run(),
  tag: (editor, { tag }) => setTag(editor, tag),
  link: (editor, { value }) => setLinkMark(editor, value),
  unlink: (editor) => editor.chain().focus().unsetLink().run(),
  undo: (editor) => runCommand(editor, 'undo'),
  redo: (editor) => runCommand(editor, 'redo'),
}

/** Runs `command` on the editor's selection and focuses it; false when nothing ran, e.g. for a feature that is off. */
export function runToolbarCommand(
  editor: Editor | null,
  command: ToolbarCommand,
): boolean {
  const live = liveEditor(editor)
  if (!live) return false
  const run = RUNNERS[command.type] as (
    editor: Editor,
    command: ToolbarCommand,
  ) => boolean
  return run(live, command)
}

/** Whether `transaction` comes from a click on a link, which asks to open the link picker. */
export function isLinkEditRequest(transaction: Transaction) {
  return transaction.getMeta(LINK_EDIT_META) === true
}
