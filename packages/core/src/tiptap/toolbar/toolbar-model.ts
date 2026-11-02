import type { Editor } from '@tiptap/core'

import type {
  RichTextAlignItem,
  RichTextListItem,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

import { type LinkMarkValue, setLinkMark } from '#tiptap/extensions'
import {
  HEADING_LEVELS,
  LINK_MARK_NAME,
  type TextAlignment,
} from '#tiptap/schema'

import { type ResolvedEntry, isAlignAtom } from './capabilities/resolve.js'
import { liveEditor } from './live-editor.js'

export interface ToolState {
  readonly active: boolean
  readonly enabled: boolean
}

export interface HistoryState {
  readonly canUndo: boolean
  readonly canRedo: boolean
}

type HeadingLevel = (typeof HEADING_LEVELS)[number]

export type TagValue = 'paragraph' | `h${HeadingLevel}`

export type ToggleNode = 'blockquote' | 'codeBlock'

type ToolbarMark = 'bold' | 'italic' | 'strike' | 'code' | 'highlight'

type AtomTool = ToolbarMark | ToggleNode | 'link'

export type ToolbarTool = AtomTool | RichTextAlignItem | RichTextListItem

export interface ToolbarState {
  readonly tools: Partial<Record<ToolbarTool, ToolState>>
  /** The block type at the selection; null when the toolbar has no tag selection. */
  readonly tag: TagValue | null
  readonly history: HistoryState
}

export type ToolbarCommand =
  | { readonly type: 'mark'; readonly mark: string }
  | { readonly type: 'node'; readonly node: ToggleNode }
  | {
      readonly type: 'list'
      /** Null lifts the selection out of the active list. */
      readonly list: RichTextListItem | null
    }
  | { readonly type: 'align'; readonly align: RichTextAlignItem }
  | { readonly type: 'tag'; readonly tag: TagValue }
  | { readonly type: 'link'; readonly value: LinkMarkValue }
  | { readonly type: 'unlink' }
  | { readonly type: 'undo' }
  | { readonly type: 'redo' }

const INACTIVE: ToolState = { active: false, enabled: false }

const NODE_TOGGLES = {
  blockquote: 'toggleBlockquote',
  codeBlock: 'toggleCodeBlock',
} as const satisfies Record<ToggleNode, string>

const LIST_TOGGLES = {
  bulletList: 'toggleBulletList',
  orderedList: 'toggleOrderedList',
} as const satisfies Record<RichTextListItem, string>

const ALIGNMENTS = {
  alignLeft: 'left',
  alignCenter: 'center',
  alignRight: 'right',
  alignJustify: 'justify',
} as const satisfies Record<RichTextAlignItem, TextAlignment>

const LIST_ITEMS = Object.keys(LIST_TOGGLES) as RichTextListItem[]
const ALIGN_ITEMS = Object.keys(ALIGNMENTS) as RichTextAlignItem[]

const ALL_TAGS: readonly TagValue[] = [
  'paragraph',
  ...HEADING_LEVELS.map((level) => `h${level}` as const),
]
const HEADING_TAGS = ALL_TAGS.slice(1)

function stateRecord<K extends string>(
  keys: readonly K[],
  stateOf: (key: K) => ToolState,
) {
  return Object.fromEntries(keys.map((key) => [key, stateOf(key)])) as Record<
    K,
    ToolState
  >
}

function hasCommand(editor: Editor, name: string) {
  return Object.hasOwn(editor.extensionManager.commands, name)
}

export function markState(editor: Editor | null, mark: string): ToolState {
  const live = liveEditor(editor)
  if (!live) return INACTIVE
  return { active: live.isActive(mark), enabled: live.can().toggleMark(mark) }
}

export function nodeState(editor: Editor | null, node: ToggleNode): ToolState {
  const live = liveEditor(editor)
  if (!live) return INACTIVE
  return {
    active: live.isActive(node),
    enabled: live.can()[NODE_TOGGLES[node]](),
  }
}

/** A link can be set on a non-empty selection, or edited where one already is. */
export function linkState(editor: Editor | null): ToolState {
  const live = liveEditor(editor)
  if (!live) return INACTIVE
  const active = live.isActive(LINK_MARK_NAME)
  return {
    active,
    enabled:
      (active || !live.state.selection.empty) &&
      live.can().setMark(LINK_MARK_NAME),
  }
}

function activeList(editor: Editor): RichTextListItem | null {
  if (editor.isActive('bulletList')) return 'bulletList'
  return editor.isActive('orderedList') ? 'orderedList' : null
}

/**
 * At most one list is active, the bullet list inside both. Lists missing from
 * `items` stay disabled: a disabled feature unregisters its command.
 */
export function listState(
  editor: Editor | null,
  items: readonly RichTextListItem[],
): Record<RichTextListItem, ToolState> {
  const live = liveEditor(editor)
  if (!live) return stateRecord(LIST_ITEMS, () => INACTIVE)
  const active = activeList(live)
  const can = live.can()
  return stateRecord(LIST_ITEMS, (item) => ({
    active: item === active,
    enabled: items.includes(item) && can[LIST_TOGGLES[item]](),
  }))
}

function currentAlignment(editor: Editor | null, enabled: boolean) {
  if (!editor) return ALIGNMENTS.alignLeft
  if (!enabled) return null
  return (
    (['center', 'right', 'justify'] as const).find((align) =>
      editor.isActive({ textAlign: align }),
    ) ?? ALIGNMENTS.alignLeft
  )
}

/** Left alignment counts as active wherever no other alignment is set. */
export function alignState(
  editor: Editor | null,
): Record<RichTextAlignItem, ToolState> {
  const live = liveEditor(editor)
  const enabled = live?.can().setTextAlign('left') ?? false
  const current = currentAlignment(live, enabled)
  return stateRecord(ALIGN_ITEMS, (item) => ({
    active: ALIGNMENTS[item] === current,
    enabled,
  }))
}

export function tagState(editor: Editor | null): TagValue {
  const live = liveEditor(editor)
  const level =
    live &&
    HEADING_LEVELS.find((candidate) =>
      live.isActive('heading', { level: candidate }),
    )
  return level ? `h${level}` : 'paragraph'
}

export function historyState(editor: Editor | null): HistoryState {
  const live = liveEditor(editor)
  if (!live || !hasCommand(live, 'undo')) {
    return { canUndo: false, canRedo: false }
  }
  const can = live.can()
  return { canUndo: can.undo(), canRedo: can.redo() }
}

export function tagValues(
  singleBlock: SingleBlockConfig | null | undefined,
): readonly TagValue[] {
  return singleBlock?.tag === 'heading' ? HEADING_TAGS : ALL_TAGS
}

export function headingLevelOf(tag: TagValue): HeadingLevel | null {
  return tag === 'paragraph' ? null : (Number(tag.slice(1)) as HeadingLevel)
}

export function activeItems<K extends ToolbarTool>(
  items: readonly K[],
  states: Readonly<Record<K, ToolState>> | null,
): K[] {
  return items.filter((item) => states?.[item].active)
}

const ATOM_STATES: Readonly<
  Record<AtomTool, (editor: Editor | null) => ToolState>
> = {
  bold: (editor) => markState(editor, 'bold'),
  italic: (editor) => markState(editor, 'italic'),
  strike: (editor) => markState(editor, 'strike'),
  code: (editor) => markState(editor, 'code'),
  highlight: (editor) => markState(editor, 'highlight'),
  link: linkState,
  blockquote: (editor) => nodeState(editor, 'blockquote'),
  codeBlock: (editor) => nodeState(editor, 'codeBlock'),
}

function isAtomTool(item: RichTextToolbarItem): item is AtomTool {
  return Object.hasOwn(ATOM_STATES, item)
}

function groupState(editor: Editor | null, group: readonly ToolbarTool[]) {
  const [first] = group
  const states: Readonly<Partial<Record<ToolbarTool, ToolState>>> =
    first !== undefined && isAlignAtom(first)
      ? alignState(editor)
      : listState(editor, group as readonly RichTextListItem[])
  return Object.fromEntries(group.map((item) => [item, states[item]]))
}

/** The state of every item in `entries`, as `getRichtextCapabilities` resolves them. */
export function toolbarState(
  editor: Editor | null,
  entries: readonly ResolvedEntry[],
): ToolbarState {
  const tools: Partial<Record<ToolbarTool, ToolState>> = {}
  for (const entry of entries) {
    if (Array.isArray(entry)) {
      Object.assign(tools, groupState(editor, entry as readonly ToolbarTool[]))
    } else if (isAtomTool(entry as RichTextToolbarItem)) {
      const atom = entry as AtomTool
      tools[atom] = ATOM_STATES[atom](editor)
    }
  }
  return {
    tools,
    tag: entries.includes('tags') ? tagState(editor) : null,
    history: historyState(editor),
  }
}

type CommandOf<T extends ToolbarCommand['type']> = Extract<
  ToolbarCommand,
  { type: T }
>

function setTag(editor: Editor, tag: TagValue) {
  const level = headingLevelOf(tag)
  const chain = editor.chain().focus()
  return (level ? chain.setHeading({ level }) : chain.setParagraph()).run()
}

function toggleList(editor: Editor, list: RichTextListItem | null) {
  const target = list ?? activeList(editor)
  return target ? editor.chain().focus()[LIST_TOGGLES[target]]().run() : false
}

function runHistory(editor: Editor, direction: 'undo' | 'redo') {
  return (
    hasCommand(editor, direction) && editor.chain().focus()[direction]().run()
  )
}

const RUNNERS: {
  readonly [T in ToolbarCommand['type']]: (
    editor: Editor,
    command: CommandOf<T>,
  ) => boolean
} = {
  mark: (editor, { mark }) => editor.chain().focus().toggleMark(mark).run(),
  node: (editor, { node }) =>
    editor.chain().focus()[NODE_TOGGLES[node]]().run(),
  list: (editor, { list }) => toggleList(editor, list),
  align: (editor, { align }) =>
    editor.chain().focus().setTextAlign(ALIGNMENTS[align]).run(),
  tag: (editor, { tag }) => setTag(editor, tag),
  link: (editor, { value }) => setLinkMark(editor, value),
  unlink: (editor) => editor.chain().focus().unsetLink().run(),
  undo: (editor) => runHistory(editor, 'undo'),
  redo: (editor) => runHistory(editor, 'redo'),
}

/** Runs `command` on the editor's selection and focuses it; false when nothing ran. */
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
