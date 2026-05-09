import type { Editor } from '@tiptap/core'

import type {
  RichTextAlignItem,
  RichTextFieldMeta,
  RichTextListItem,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

type FeaturesConfig = RichTextFieldMeta['features']

const MARK_ITEMS: readonly RichTextToolbarItem[] = [
  'bold',
  'italic',
  'strike',
  'code',
  'highlight',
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

interface CapabilityProbe {
  hasMark: (name: string) => boolean
  hasNode: (name: string) => boolean
  hasExtension: (name: string) => boolean
}

function probeEditor(editor: Editor | null): CapabilityProbe {
  if (!editor) {
    return {
      hasMark: () => true,
      hasNode: () => true,
      hasExtension: () => true,
    }
  }
  return {
    hasMark: (name) => Object.hasOwn(editor.schema.marks, name),
    hasNode: (name) => Object.hasOwn(editor.schema.nodes, name),
    hasExtension: (name) =>
      editor.extensionManager.extensions.some((ext) => ext.name === name),
  }
}

type Availability = (probe: CapabilityProbe) => boolean

const ITEM_AVAILABILITY: Readonly<Record<RichTextToolbarItem, Availability>> = {
  bold: (p) => p.hasMark('bold'),
  italic: (p) => p.hasMark('italic'),
  strike: (p) => p.hasMark('strike'),
  code: (p) => p.hasMark('code'),
  highlight: (p) => p.hasMark('highlight'),
  bulletList: (p) => p.hasNode('bulletList'),
  orderedList: (p) => p.hasNode('orderedList'),
  blockquote: (p) => p.hasNode('blockquote'),
  codeBlock: (p) => p.hasNode('codeBlock'),
  tags: (p) => p.hasNode('heading') || p.hasNode('paragraph'),
  alignLeft: (p) => p.hasExtension('textAlign'),
  alignCenter: (p) => p.hasExtension('textAlign'),
  alignRight: (p) => p.hasExtension('textAlign'),
  alignJustify: (p) => p.hasExtension('textAlign'),
  separator: () => true,
}

function isItemAvailable(
  item: RichTextToolbarItem,
  probe: CapabilityProbe,
): boolean {
  return ITEM_AVAILABILITY[item](probe)
}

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
  ]
}

interface CapabilitiesParams {
  singleBlock?: SingleBlockConfig | null
  features?: FeaturesConfig
}

function isAlignAtom(item: RichTextToolbarItem): item is RichTextAlignItem {
  return ALIGN_SET.has(item)
}

function isListAtom(item: RichTextToolbarItem): item is RichTextListItem {
  return LIST_SET.has(item)
}

export function getRichtextCapabilities(
  editor: Editor | null,
  { singleBlock, features }: CapabilitiesParams,
): ResolvedEntry[] {
  const probe = probeEditor(editor)
  const requested: readonly ResolvedEntry[] =
    features === undefined || features === 'auto'
      ? autoItemsFor(singleBlock)
      : (features as readonly ResolvedEntry[])

  const filtered: ResolvedEntry[] = []
  for (const entry of requested) {
    if (Array.isArray(entry)) {
      const kept = entry.filter((i) => isItemAvailable(i, probe))
      if (kept.length > 0) filtered.push(kept)
      continue
    }
    const atom = entry as ResolvedAtom
    if (!isItemAvailable(atom, probe)) continue
    if (isAlignAtom(atom) || isListAtom(atom)) {
      filtered.push([atom])
      continue
    }
    filtered.push(atom)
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
