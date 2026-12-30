import { type Editor, findParentNodeClosestToPos } from '@tiptap/core'
import { pick } from 'es-toolkit'

import type { RichTextAlignItem, RichTextListItem } from '#schema'
import type { LinkMarkValue } from '#tiptap/schema'

import {
  linkMarkValueOf,
  readLinkMarkAttrs,
} from '#tiptap/extensions/link-mark.js'
import { HEADING_LEVELS, LINK_MARK_NAME, TEXT_ALIGNMENTS } from '#tiptap/schema'
import {
  ALIGN_ITEMS,
  LIST_ITEMS,
} from '#tiptap/toolbar/capabilities/resolve.js'

import type { ToolbarLayoutEntry } from './toolbar-layout.js'

import { liveEditor } from './live-editor.js'
import {
  ALIGNMENTS,
  type AtomTool,
  isAtomTool,
  isToggleNode,
  LIST_TOGGLES,
  NODE_TOGGLES,
  type TagValue,
  type ToggleNode,
  type ToolbarTool,
} from './tools.js'

export interface ToolState {
  readonly active: boolean
  readonly enabled: boolean
}

export interface LinkState extends ToolState {
  /** The link the selection touches, which the link picker opens with; null when there is none. */
  readonly value: LinkMarkValue | null
}

export interface HistoryState {
  readonly canUndo: boolean
  readonly canRedo: boolean
}

type ToolStateOf<T extends ToolbarTool> = T extends typeof LINK_MARK_NAME
  ? LinkState
  : ToolState

type ToolStates = { readonly [T in ToolbarTool]?: ToolStateOf<T> }

export interface ToolbarState {
  readonly tools: ToolStates
  /** The block type at the selection; null when the toolbar has no tag selection. */
  readonly tag: TagValue | null
  readonly history: HistoryState
}

interface Probe {
  readonly live: Editor
  readonly can: ReturnType<Editor['can']>
}

const INACTIVE: ToolState = { active: false, enabled: false }
const NO_LINK: LinkState = { ...INACTIVE, value: null }
const NO_HISTORY: HistoryState = { canUndo: false, canRedo: false }

function stateRecord<K extends string>(
  keys: readonly K[],
  stateOf: (key: K) => ToolState,
) {
  return Object.fromEntries(keys.map((key) => [key, stateOf(key)])) as Record<
    K,
    ToolState
  >
}

const IDLE_LISTS = stateRecord(LIST_ITEMS, () => INACTIVE)

function probeOf(editor: Editor | null): Probe | null {
  const live = liveEditor(editor)
  return live ? { live, can: live.can() } : null
}

function markOf(probe: Probe | null, mark: string): ToolState {
  if (!probe) return INACTIVE
  const { live, can } = probe
  return { active: live.isActive(mark), enabled: can.toggleMark(mark) }
}

function nodeOf(probe: Probe | null, node: ToggleNode): ToolState {
  if (!probe) return INACTIVE
  const command = NODE_TOGGLES[node]
  const { live, can } = probe
  return {
    active: live.isActive(node),
    enabled: command in can && can[command](),
  }
}

function linkOf(probe: Probe | null): LinkState {
  if (!probe) return NO_LINK
  const { live, can } = probe
  const active = live.isActive(LINK_MARK_NAME)
  return {
    active,
    enabled:
      (active || !live.state.selection.empty) && can.setMark(LINK_MARK_NAME),
    value: linkMarkValueOf(
      readLinkMarkAttrs(live.getAttributes(LINK_MARK_NAME)),
    ),
  }
}

function atomOf(probe: Probe | null, item: AtomTool): ToolState | LinkState {
  if (item === LINK_MARK_NAME) return linkOf(probe)
  return isToggleNode(item) ? nodeOf(probe, item) : markOf(probe, item)
}

/** The innermost of the `names` nodes around the selection. */
export function innermostNode<T extends string>(
  editor: Editor,
  names: readonly T[],
): T | null {
  const active = names.filter((name) => editor.isActive(name))
  const closest = findParentNodeClosestToPos(
    editor.state.selection.$from,
    ({ type }) => active.includes(type.name as T),
  )
  return (closest?.node.type.name as T | undefined) ?? active[0] ?? null
}

export const activeList = (editor: Editor): RichTextListItem | null =>
  innermostNode(editor, LIST_ITEMS)

function listsOf(probe: Probe | null): Record<RichTextListItem, ToolState> {
  if (!probe) return IDLE_LISTS
  const { live, can } = probe
  const active = activeList(live)
  return stateRecord(LIST_ITEMS, (item) => {
    const command = LIST_TOGGLES[item]
    return {
      active: item === active,
      enabled: command in can && can[command](),
    }
  })
}

function currentAlignment(live: Editor | null, enabled: boolean) {
  if (!live) return ALIGNMENTS.alignLeft
  if (!enabled) return null
  return (
    TEXT_ALIGNMENTS.find((align) => live.isActive({ textAlign: align })) ??
    ALIGNMENTS.alignLeft
  )
}

function alignmentsOf(
  probe: Probe | null,
): Record<RichTextAlignItem, ToolState> {
  const enabled =
    probe !== null &&
    'setTextAlign' in probe.can &&
    probe.can.setTextAlign(ALIGNMENTS.alignLeft)
  const current = currentAlignment(probe?.live ?? null, enabled)
  return stateRecord(ALIGN_ITEMS, (item) => ({
    active: ALIGNMENTS[item] === current,
    enabled,
  }))
}

function tagOf(live: Editor | null): TagValue {
  const level =
    live &&
    HEADING_LEVELS.find((candidate) =>
      live.isActive('heading', { level: candidate }),
    )
  return level ? `h${level}` : 'paragraph'
}

function historyOf(probe: Probe | null): HistoryState {
  if (!probe || !('undo' in probe.can)) return NO_HISTORY
  return { canUndo: probe.can.undo(), canRedo: probe.can.redo() }
}

/** The state of one atom tool. A link can be set on a non-empty selection or edited where one is, and its state carries that link. */
export function atomState<T extends AtomTool>(
  editor: Editor | null,
  item: T,
): ToolStateOf<T> {
  return atomOf(probeOf(editor), item) as ToolStateOf<T>
}

/** At most one list is active, the bullet list inside both; a list whose feature is off has no command and stays disabled. */
export function listState(editor: Editor | null) {
  return listsOf(probeOf(editor))
}

/** Left alignment counts as active wherever no other alignment is set. */
export function alignState(editor: Editor | null) {
  return alignmentsOf(probeOf(editor))
}

export function tagState(editor: Editor | null) {
  return tagOf(liveEditor(editor))
}

export function historyState(editor: Editor | null) {
  return historyOf(probeOf(editor))
}

export function activeItems<K extends ToolbarTool>(
  items: readonly K[],
  states: Readonly<Record<K, ToolState>> | null,
): K[] {
  return items.filter((item) => states?.[item].active)
}

function entryStates(
  probe: Probe | null,
  entry: ToolbarLayoutEntry,
): ToolStates {
  if (entry.kind === 'align') return pick(alignmentsOf(probe), entry.items)
  if (entry.kind === 'list') return pick(listsOf(probe), entry.items)
  if (entry.kind !== 'tool' || !isAtomTool(entry.tool)) return {}
  return { [entry.tool]: atomOf(probe, entry.tool) }
}

/** The state of every tool in `layout`, read from one snapshot of the editor. */
export function toolbarState(
  editor: Editor | null,
  layout: readonly ToolbarLayoutEntry[],
): ToolbarState {
  const probe = probeOf(editor)
  const tools: ToolStates = {}
  for (const entry of layout) Object.assign(tools, entryStates(probe, entry))
  return {
    tools,
    tag: layout.some((entry) => entry.kind === 'tags')
      ? tagOf(probe?.live ?? null)
      : null,
    history: historyOf(probe),
  }
}
