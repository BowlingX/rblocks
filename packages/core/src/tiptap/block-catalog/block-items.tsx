'use client'

import { type ReactNode, useMemo } from 'react'

import {
  Code2,
  Film,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  List,
  ListOrdered,
  Quote,
  Table,
  Type,
} from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import {
  type BlockField,
  type BlockKind,
  insertableBlocks,
} from '#tiptap/blocks'

import { messages } from './block-items.lang.js'

export interface BlockItem {
  kind: BlockKind
  label: string
  /** What it is found by besides its label. */
  keywords: readonly string[]
  icon: ReactNode
  /** Typed at the start of a line, followed by a space, it turns the line into the block. */
  markdown?: string
}

export interface BlockItemGroup {
  id: 'basic' | 'media'
  label: string
  items: readonly BlockItem[]
}

const LOOKS: Readonly<Record<BlockKind, Omit<BlockItem, 'kind' | 'label'>>> = {
  paragraph: { icon: <Type />, keywords: ['paragraph', 'plain'] },
  heading1: {
    icon: <Heading1 />,
    keywords: ['h1', 'heading1', 'title'],
    markdown: '#',
  },
  heading2: {
    icon: <Heading2 />,
    keywords: ['h2', 'heading2', 'subtitle'],
    markdown: '##',
  },
  heading3: {
    icon: <Heading3 />,
    keywords: ['h3', 'heading3', 'subtitle'],
    markdown: '###',
  },
  bulletList: {
    icon: <List />,
    keywords: ['ul', 'bullet', 'unordered'],
    markdown: '-',
  },
  orderedList: {
    icon: <ListOrdered />,
    keywords: ['ol', 'ordered', '1.'],
    markdown: '1.',
  },
  blockquote: {
    icon: <Quote />,
    keywords: ['blockquote', 'citation'],
    markdown: '>',
  },
  codeBlock: {
    icon: <Code2 />,
    keywords: ['codeblock', 'pre', 'snippet'],
    markdown: '```',
  },
  table: { icon: <Table />, keywords: ['grid', 'cells', 'rows', 'columns'] },
  image: {
    icon: <ImagePlus />,
    keywords: ['image', 'img', 'photo', 'picture', 'media'],
  },
  video: { icon: <Film />, keywords: ['video', 'movie', 'media'] },
}

const MEDIA: ReadonlySet<BlockKind> = new Set(['image', 'video'])
const LAST_BASIC: BlockKind = 'table'

function labelOf(kind: BlockKind, intl: IntlShape) {
  switch (kind) {
    case 'paragraph':
      return intl.formatMessage(messages.text)
    case 'heading1':
    case 'heading2':
    case 'heading3':
      return intl.formatMessage(messages.heading, { level: kind.at(-1)! })
    default:
      return intl.formatMessage(messages[kind])
  }
}

function itemOf(kind: BlockKind, intl: IntlShape): BlockItem {
  return { kind, label: labelOf(kind, intl), ...LOOKS[kind] }
}

/** The blocks a field takes, text first and media last; no empty groups. */
export function blockItemGroups(
  field: BlockField,
  intl: IntlShape,
): BlockItemGroup[] {
  const items = insertableBlocks(field).map((kind) => itemOf(kind, intl))
  const basic = items.filter(({ kind }) => !MEDIA.has(kind))
  const groups: BlockItemGroup[] = [
    {
      id: 'basic',
      label: intl.formatMessage(messages.basicBlocks),
      items: basic.toSorted(
        (a, b) => Number(a.kind === LAST_BASIC) - Number(b.kind === LAST_BASIC),
      ),
    },
    {
      id: 'media',
      label: intl.formatMessage(messages.media),
      items: items.filter(({ kind }) => MEDIA.has(kind)),
    },
  ]
  return groups.filter((group) => group.items.length > 0)
}

export function useBlockItemGroups({
  singleBlock,
  features,
  assets,
  tables,
}: BlockField) {
  const intl = useIntl()
  return useMemo(
    () => blockItemGroups({ singleBlock, features, assets, tables }, intl),
    [singleBlock, features, assets, tables, intl],
  )
}

function rankOf({ label, keywords }: BlockItem, needle: string) {
  const name = label.toLocaleLowerCase()
  if (name.startsWith(needle)) return 0
  if (name.includes(needle)) return 1
  return keywords.some((keyword) => keyword.includes(needle)) ? 2 : null
}

/** The items `query` finds, best match first. */
export function findBlockItems(
  groups: readonly BlockItemGroup[],
  query: string,
): BlockItem[] {
  const needle = query.toLocaleLowerCase()
  return groups
    .flatMap(({ items }) => items)
    .flatMap((item) => {
      const rank = rankOf(item, needle)
      return rank === null ? [] : [{ item, rank }]
    })
    .toSorted((a, b) => a.rank - b.rank)
    .map(({ item }) => item)
}

/** Items under a heading; without a label they stand on their own. */
export interface BlockSection {
  id: string
  label?: string
  items: readonly BlockItem[]
}

/** The groups, or what `query` finds in them without headings. */
export function blockSections(
  groups: readonly BlockItemGroup[],
  query: string | null,
): readonly BlockSection[] {
  if (!query) return groups
  const items = findBlockItems(groups, query)
  return items.length > 0 ? [{ id: 'found', items }] : []
}
