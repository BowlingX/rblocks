'use client'

import {
  Fragment,
  type ReactNode,
  memo,
  useMemo,
  useCallback,
  MouseEvent,
} from 'react'

import type { Editor } from '@tiptap/core'

import { useIntl } from 'react-intl'

import type {
  RichTextAlignItem,
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextListItem,
  RichTextToolbarItem,
  SingleBlockConfig,
} from '#schema'

import { Toolbar } from '#ui/toolbar'

import { AssetCaptionToggle } from './asset-caption-toggle.js'
import {
  type ResolvedEntry,
  type ResolvedGroup,
  getRichtextCapabilities,
} from './capabilities.js'
import { EditImageButton } from './edit-image-button.js'
import { LinkButton } from './link-button.js'
import { ListToggleGroup } from './list-toggle-group.js'
import {
  BoldButton,
  HighlightButton,
  InlineCodeButton,
  ItalicButton,
  StrikeButton,
} from './mark-button.js'
import { BlockquoteButton, CodeBlockButton } from './node-button.js'
import { messages } from './richtext-toolbar.lang.js'
import { TagSelection } from './tag-selection.js'
import { TextAlignToggleGroup } from './text-align-toggle-group.js'

interface RichtextToolbarProps {
  editor: Editor | null
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
  /** Aria label for the toolbar root. */
  'aria-label'?: string
  className?: string
}

interface RenderContext {
  editor: Editor
  singleBlock: SingleBlockConfig | null | undefined
  assets: RichTextAssetsMeta | null | undefined
}

type AtomRenderer = (ctx: RenderContext) => ReactNode

type AtomKey = Exclude<
  RichTextToolbarItem,
  RichTextAlignItem | RichTextListItem | 'separator'
>

const ATOM_RENDERERS: Readonly<Record<AtomKey, AtomRenderer>> = {
  tags: ({ editor, singleBlock }) => (
    <TagSelection editor={editor} singleBlock={singleBlock} />
  ),
  bold: ({ editor }) => <BoldButton editor={editor} />,
  italic: ({ editor }) => <ItalicButton editor={editor} />,
  strike: ({ editor }) => <StrikeButton editor={editor} />,
  code: ({ editor }) => <InlineCodeButton editor={editor} />,
  highlight: ({ editor }) => <HighlightButton editor={editor} />,
  blockquote: ({ editor }) => <BlockquoteButton editor={editor} />,
  codeBlock: ({ editor }) => <CodeBlockButton editor={editor} />,
  link: ({ editor, assets }) => <LinkButton editor={editor} assets={assets} />,
  editImage: ({ editor, assets }) => (
    <EditImageButton editor={editor} assets={assets} />
  ),
  assetCaption: ({ editor }) => <AssetCaptionToggle editor={editor} />,
}

function renderGroup(items: ResolvedGroup, ctx: RenderContext, key: string) {
  const first = items[0]
  if (
    first === 'alignLeft' ||
    first === 'alignCenter' ||
    first === 'alignRight' ||
    first === 'alignJustify'
  ) {
    return (
      <TextAlignToggleGroup
        key={key}
        editor={ctx.editor}
        items={items as readonly RichTextAlignItem[]}
      />
    )
  }
  return (
    <ListToggleGroup
      key={key}
      editor={ctx.editor}
      items={items as readonly RichTextListItem[]}
    />
  )
}

function needsImplicitSeparator(
  prev: ResolvedEntry | undefined,
  entry: ResolvedEntry,
) {
  if (prev === undefined || prev === 'separator' || entry === 'separator') {
    return false
  }
  return Array.isArray(prev) || Array.isArray(entry)
}

function groupKey(items: ResolvedGroup) {
  return `group-${items.join('-')}`
}

function renderEntry(
  entry: ResolvedEntry,
  ctx: RenderContext,
  separatorKey: string,
) {
  if (entry === 'separator') {
    return <Toolbar.Separator key={separatorKey} />
  }
  if (Array.isArray(entry)) {
    return renderGroup(entry, ctx, groupKey(entry))
  }
  const atom = entry as AtomKey
  return <Fragment key={atom}>{ATOM_RENDERERS[atom](ctx)}</Fragment>
}

function renderEntries(entries: readonly ResolvedEntry[], ctx: RenderContext) {
  const out: ReactNode[] = []
  let prev: ResolvedEntry | undefined
  let sepCount = 0
  for (const entry of entries) {
    if (needsImplicitSeparator(prev, entry)) {
      out.push(<Toolbar.Separator key={`auto-sep-${++sepCount}`} />)
    }
    out.push(renderEntry(entry, ctx, `sep-${++sepCount}`))
    prev = entry
  }
  return out
}

export const RichtextToolbar = memo(function RichtextToolbar({
  editor,
  singleBlock,
  features,
  assets,
  'aria-label': ariaLabel,
  className,
}: RichtextToolbarProps) {
  const intl = useIntl()
  const entries = useMemo(
    () => getRichtextCapabilities(editor, { singleBlock, features, assets }),
    [editor, singleBlock, features, assets],
  )

  const onToolbarClick = useCallback((e: MouseEvent) => {
    e.stopPropagation()
  }, [])

  if (!editor || entries.length === 0) return null

  return (
    <Toolbar.Root
      onClick={onToolbarClick}
      aria-label={ariaLabel ?? intl.formatMessage(messages.textFormatting)}
      className={className}
    >
      {renderEntries(entries, { editor, singleBlock, assets })}
    </Toolbar.Root>
  )
})
