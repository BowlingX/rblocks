'use client'

import { Fragment, type ReactNode, memo, useMemo } from 'react'

import type { Editor } from '@tiptap/core'

import type {
  RichTextFieldMeta,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

import { Toolbar } from '#ui/toolbar'

import { getRichtextCapabilities } from './capabilities.js'
import { HeadingSelect } from './heading-select.js'
import { ListToggleGroup } from './list-toggle-group.js'
import {
  BoldButton,
  HighlightButton,
  InlineCodeButton,
  ItalicButton,
  StrikeButton,
} from './mark-button.js'
import { BlockquoteButton, CodeBlockButton } from './node-button.js'
import { TextAlignToggleGroup } from './text-align-toggle-group.js'

interface RichtextToolbarProps {
  editor: Editor | null
  singleBlock?: SingleBlockConfig | null
  toolbar?: RichTextFieldMeta['toolbar']
  /** Aria label for the toolbar root. */
  'aria-label'?: string
  className?: string
}

interface RenderContext {
  editor: Editor
  singleBlock: SingleBlockConfig | null | undefined
}

type Renderer = (ctx: RenderContext) => ReactNode

const ITEM_RENDERERS: Readonly<Record<RichTextToolbarItem, Renderer>> = {
  separator: () => null,
  heading: ({ editor, singleBlock }) => (
    <HeadingSelect editor={editor} singleBlock={singleBlock} />
  ),
  bold: ({ editor }) => <BoldButton editor={editor} />,
  italic: ({ editor }) => <ItalicButton editor={editor} />,
  strike: ({ editor }) => <StrikeButton editor={editor} />,
  code: ({ editor }) => <InlineCodeButton editor={editor} />,
  highlight: ({ editor }) => <HighlightButton editor={editor} />,
  blockquote: ({ editor }) => <BlockquoteButton editor={editor} />,
  codeBlock: ({ editor }) => <CodeBlockButton editor={editor} />,
  bulletList: ({ editor }) => <ListToggleGroup editor={editor} />,
  orderedList: ({ editor }) => <ListToggleGroup editor={editor} />,
  alignLeft: ({ editor }) => <TextAlignToggleGroup editor={editor} />,
  alignCenter: ({ editor }) => <TextAlignToggleGroup editor={editor} />,
  alignRight: ({ editor }) => <TextAlignToggleGroup editor={editor} />,
  alignJustify: ({ editor }) => <TextAlignToggleGroup editor={editor} />,
}

const ITEM_GROUP: Partial<Record<RichTextToolbarItem, string>> = {
  bulletList: 'lists',
  orderedList: 'lists',
  alignLeft: 'align',
  alignCenter: 'align',
  alignRight: 'align',
  alignJustify: 'align',
}

function renderItems(
  items: readonly RichTextToolbarItem[],
  ctx: RenderContext,
): ReactNode[] {
  const out: ReactNode[] = []
  const groupsRendered = new Set<string>()
  let separatorIndex = 0

  for (const item of items) {
    if (item === 'separator') {
      separatorIndex += 1
      out.push(<Toolbar.Separator key={`sep-${separatorIndex}`} />)
      continue
    }
    const group = ITEM_GROUP[item]
    if (group) {
      if (groupsRendered.has(group)) continue
      groupsRendered.add(group)
      out.push(<Fragment key={group}>{ITEM_RENDERERS[item](ctx)}</Fragment>)
      continue
    }
    out.push(<Fragment key={item}>{ITEM_RENDERERS[item](ctx)}</Fragment>)
  }
  return out
}

export const RichtextToolbar = memo(function RichtextToolbar({
  editor,
  singleBlock,
  toolbar,
  'aria-label': ariaLabel = 'Text formatting',
  className,
}: RichtextToolbarProps) {
  const items = useMemo(
    () => getRichtextCapabilities(editor, { singleBlock, toolbar }),
    [editor, singleBlock, toolbar],
  )

  if (!editor || items.length === 0) return null

  return (
    <Toolbar.Root aria-label={ariaLabel} className={className}>
      {renderItems(items, { editor, singleBlock })}
    </Toolbar.Root>
  )
})
