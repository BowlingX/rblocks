import type { Editor } from '@tiptap/core'

import type {
  RichTextFieldMeta,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

type ToolbarConfig = RichTextFieldMeta['toolbar']

const MARK_ITEMS: readonly RichTextToolbarItem[] = [
  'bold',
  'italic',
  'strike',
  'code',
  'highlight',
]
const ALIGN_ITEMS: readonly RichTextToolbarItem[] = [
  'alignLeft',
  'alignCenter',
  'alignRight',
  'alignJustify',
]
const LIST_ITEMS: readonly RichTextToolbarItem[] = ['bulletList', 'orderedList']
const BLOCK_ITEMS: readonly RichTextToolbarItem[] = ['blockquote', 'codeBlock']
const STRUCTURAL_ITEMS: readonly RichTextToolbarItem[] = ['heading']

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
  heading: (p) => p.hasNode('heading'),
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
): RichTextToolbarItem[] {
  if (singleBlock?.tag === 'inline') {
    return [...MARK_ITEMS]
  }
  if (singleBlock?.tag === 'paragraph') {
    return [...MARK_ITEMS, 'separator', ...ALIGN_ITEMS]
  }
  if (singleBlock?.tag === 'heading') {
    return [
      ...STRUCTURAL_ITEMS,
      'separator',
      ...MARK_ITEMS,
      'separator',
      ...ALIGN_ITEMS,
    ]
  }
  return [
    ...STRUCTURAL_ITEMS,
    'separator',
    ...MARK_ITEMS,
    'separator',
    ...ALIGN_ITEMS,
    'separator',
    ...LIST_ITEMS,
    ...BLOCK_ITEMS,
  ]
}

interface CapabilitiesParams {
  singleBlock?: SingleBlockConfig | null
  toolbar?: ToolbarConfig
}

/**
 * Computes the ordered list of toolbar items to render for the given editor
 * and config. Falls back to a sensible default ("auto") when no toolbar is
 * specified and applies `singleBlock` constraints; explicit arrays are honored
 * in order. Items whose extension isn't registered on the editor are dropped.
 */
export function getRichtextCapabilities(
  editor: Editor | null,
  { singleBlock, toolbar }: CapabilitiesParams,
): RichTextToolbarItem[] {
  const probe = probeEditor(editor)
  const requested =
    toolbar === undefined || toolbar === 'auto'
      ? autoItemsFor(singleBlock)
      : [...toolbar]

  const filtered = requested.filter((item) => isItemAvailable(item, probe))
  return collapseSeparators(filtered)
}

function collapseSeparators(
  items: RichTextToolbarItem[],
): RichTextToolbarItem[] {
  const out: RichTextToolbarItem[] = []
  for (const item of items) {
    if (item === 'separator') {
      const prev = out.at(-1)
      if (!prev || prev === 'separator') continue
    }
    out.push(item)
  }
  while (out.at(-1) === 'separator') out.pop()
  return out
}
