import type {
  RichTextAlignItem,
  RichTextBlockItem,
  RichTextListItem,
  RichTextMarkItem,
  SingleBlockConfig,
} from '#schema'

import {
  HEADING_LEVELS,
  type HeadingLevel,
  LINK_MARK_NAME,
  type TextAlignment,
} from '#tiptap/schema'
import { MARK_ITEMS } from '#tiptap/toolbar/capabilities/resolve.js'

export type ToggleNode = Extract<RichTextBlockItem, 'blockquote' | 'codeBlock'>

type ToggleMark = Exclude<RichTextMarkItem, typeof LINK_MARK_NAME>

/** A tool with a plain on/off state: a mark, the link or a block node toggle. */
export type AtomTool = RichTextMarkItem | ToggleNode

/** An atom tool that a single command switches on and off, so everything but the link. */
export type ToggleTool = ToggleMark | ToggleNode

export type ToolbarTool = AtomTool | RichTextAlignItem | RichTextListItem

export type TagValue = 'paragraph' | `h${HeadingLevel}`

export const NODE_TOGGLES = {
  blockquote: 'toggleBlockquote',
  codeBlock: 'toggleCodeBlock',
} as const satisfies Record<ToggleNode, string>

export const LIST_TOGGLES = {
  bulletList: 'toggleBulletList',
  orderedList: 'toggleOrderedList',
} as const satisfies Record<RichTextListItem, string>

export const ALIGNMENTS = {
  alignLeft: 'left',
  alignCenter: 'center',
  alignRight: 'right',
  alignJustify: 'justify',
} as const satisfies Record<RichTextAlignItem, TextAlignment>

export const TOGGLE_MARKS = MARK_ITEMS.filter(
  (item): item is ToggleMark => item !== LINK_MARK_NAME,
)

export const TOGGLE_NODES = Object.keys(NODE_TOGGLES) as ToggleNode[]

const ATOM_TOOLS = new Set<string>([...MARK_ITEMS, ...TOGGLE_NODES])

export const ALL_TAGS: readonly TagValue[] = [
  'paragraph',
  ...HEADING_LEVELS.map((level) => `h${level}` as const),
]
const HEADING_TAGS = ALL_TAGS.slice(1)

export function isAtomTool(item: string): item is AtomTool {
  return ATOM_TOOLS.has(item)
}

export function isToggleNode(item: AtomTool): item is ToggleNode {
  return Object.hasOwn(NODE_TOGGLES, item)
}

/** The block types a field offers: headings only for a heading field. */
export function tagValues(
  singleBlock: SingleBlockConfig | null | undefined,
): readonly TagValue[] {
  return singleBlock?.tag === 'heading' ? HEADING_TAGS : ALL_TAGS
}

export function headingLevelOf(tag: TagValue): HeadingLevel | null {
  return tag === 'paragraph' ? null : (Number(tag.slice(1)) as HeadingLevel)
}
