import type { Editor } from '@tiptap/core'

import type {
  RichTextAlignItem,
  RichTextBlockItem,
  RichTextListItem,
  RichTextMarkItem,
  SingleBlockConfig,
} from '#schema'
import type { CapabilitiesParams } from '#tiptap/toolbar/capabilities/availability.js'

import {
  getRichtextCapabilities,
  isAlignAtom,
  isListAtom,
  type ResolvedEntry,
  type ResolvedGroup,
} from '#tiptap/toolbar/capabilities/resolve.js'

import { type TagValue, tagValues } from './tools.js'

/** One toolbar control in render order; separators between groups are explicit entries. */
export type ToolbarLayoutEntry =
  | {
      readonly kind: 'tool'
      readonly tool: RichTextMarkItem | RichTextBlockItem
    }
  | { readonly kind: 'align'; readonly items: readonly RichTextAlignItem[] }
  | { readonly kind: 'list'; readonly items: readonly RichTextListItem[] }
  | { readonly kind: 'tags'; readonly values: readonly TagValue[] }
  | { readonly kind: 'separator' }

const SEPARATOR: ToolbarLayoutEntry = { kind: 'separator' }

function isGroup(entry: ResolvedEntry): entry is ResolvedGroup {
  return Array.isArray(entry)
}

function groupEntry(items: ResolvedGroup): ToolbarLayoutEntry {
  const lists = items.filter((item) => isListAtom(item))
  return lists.length > 0
    ? { kind: 'list', items: lists }
    : { kind: 'align', items: items.filter((item) => isAlignAtom(item)) }
}

function layoutEntry(
  entry: ResolvedEntry,
  singleBlock: SingleBlockConfig | null | undefined,
): ToolbarLayoutEntry {
  if (isGroup(entry)) return groupEntry(entry)
  if (entry === 'separator') return SEPARATOR
  if (entry === 'tags') return { kind: 'tags', values: tagValues(singleBlock) }
  return { kind: 'tool', tool: entry }
}

function needsSeparator(prev: ResolvedEntry | undefined, entry: ResolvedEntry) {
  if (prev === undefined || prev === 'separator' || entry === 'separator') {
    return false
  }
  return isGroup(prev) || isGroup(entry)
}

/** The controls a richtext toolbar shows for a field, as plain data. */
export function toolbarLayout(
  editor: Editor | null,
  params: CapabilitiesParams,
): ToolbarLayoutEntry[] {
  const layout: ToolbarLayoutEntry[] = []
  let prev: ResolvedEntry | undefined
  for (const entry of getRichtextCapabilities(editor, params)) {
    if (needsSeparator(prev, entry)) layout.push(SEPARATOR)
    layout.push(layoutEntry(entry, params.singleBlock))
    prev = entry
  }
  return layout
}
