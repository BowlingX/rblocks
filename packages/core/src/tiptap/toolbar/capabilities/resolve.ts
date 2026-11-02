import type { Editor } from '@tiptap/core'

import type {
  RichTextAlignItem,
  RichTextListItem,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

import {
  type CapabilitiesParams,
  isItemAvailable,
  probeEditor,
  type CapabilityProbe,
} from './availability.js'

const MARK_ITEMS: readonly RichTextToolbarItem[] = [
  'bold',
  'italic',
  'strike',
  'code',
  'highlight',
  'link',
]
const ALIGN_ITEMS: readonly RichTextAlignItem[] = [
  'alignLeft',
  'alignCenter',
  'alignRight',
  'alignJustify',
]
const LIST_ITEMS: readonly RichTextListItem[] = ['bulletList', 'orderedList']

const ALIGN_SET = new Set<string>(ALIGN_ITEMS)
const LIST_SET = new Set<string>(LIST_ITEMS)

export type ResolvedAtom = RichTextToolbarItem
export type ResolvedGroup = readonly RichTextToolbarItem[]
export type ResolvedEntry = ResolvedAtom | ResolvedGroup

function autoItemsFor(
  singleBlock: SingleBlockConfig | null | undefined,
): ResolvedEntry[] {
  if (singleBlock?.tag === 'inline') {
    return [...MARK_ITEMS]
  }
  if (singleBlock?.tag === 'paragraph') {
    return [...MARK_ITEMS, ALIGN_ITEMS]
  }
  if (singleBlock?.tag === 'heading') {
    return ['tags', ...MARK_ITEMS, ALIGN_ITEMS]
  }
  return [
    'tags',
    ...MARK_ITEMS,
    ALIGN_ITEMS,
    LIST_ITEMS,
    'blockquote',
    'codeBlock',
    // Last: the selection-dependent items, so the toolbar cannot re-flow.
    'editImage',
    'assetCaption',
  ]
}

export function isAlignAtom(
  item: RichTextToolbarItem,
): item is RichTextAlignItem {
  return ALIGN_SET.has(item)
}

function isListAtom(item: RichTextToolbarItem): item is RichTextListItem {
  return LIST_SET.has(item)
}

function resolveAtomEntry(
  atom: ResolvedAtom,
  probe: CapabilityProbe,
  params: CapabilitiesParams,
): ResolvedEntry | undefined {
  if (!isItemAvailable(atom, probe, params)) return undefined
  return isAlignAtom(atom) || isListAtom(atom) ? [atom] : atom
}

export function getRichtextCapabilities(
  editor: Editor | null,
  params: CapabilitiesParams,
): ResolvedEntry[] {
  const probe = probeEditor(editor)
  const { singleBlock, features } = params
  const requested: readonly ResolvedEntry[] =
    features === undefined || features === 'auto'
      ? autoItemsFor(singleBlock)
      : (features as readonly ResolvedEntry[])

  const filtered: ResolvedEntry[] = []
  for (const entry of requested) {
    if (Array.isArray(entry)) {
      const kept = entry.filter((i) => isItemAvailable(i, probe, params))
      if (kept.length > 0) filtered.push(kept)
      continue
    }
    const resolved = resolveAtomEntry(entry as ResolvedAtom, probe, params)
    if (resolved !== undefined) filtered.push(resolved)
  }

  return collapseSeparators(filtered)
}

function collapseSeparators(items: ResolvedEntry[]): ResolvedEntry[] {
  const out: ResolvedEntry[] = []
  for (const entry of items) {
    if (entry === 'separator') {
      const prev = out.at(-1)
      if (!prev || prev === 'separator') continue
    }
    out.push(entry)
  }
  while (out.at(-1) === 'separator') out.pop()
  return out
}
