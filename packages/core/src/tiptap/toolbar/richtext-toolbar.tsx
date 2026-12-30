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
  RichTextAssetsMeta,
  RichTextFieldMeta,
  SingleBlockConfig,
} from '#schema'

import {
  type ToggleTool,
  type ToolbarLayoutEntry,
  toolbarLayout,
} from '#tiptap/toolbar-model'
import { Toolbar, type ToolbarRootProps } from '#ui/toolbar'

import { AssetCaptionToggle } from './asset-caption-toggle.js'
import { AtomToggle } from './atom-toggle.js'
import { EditImageButton } from './edit-image-button.js'
import { LinkButton } from './link-button.js'
import { ListToggleGroup } from './list-toggle-group.js'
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
  variant?: ToolbarRootProps['variant']
  /** Items ahead of the field's tools */
  before?: ReactNode
  /** Items behind them */
  after?: ReactNode
}

interface RenderContext {
  editor: Editor
  assets: RichTextAssetsMeta | null | undefined
}

type ToolItem = Extract<ToolbarLayoutEntry, { kind: 'tool' }>['tool']

const TOOL_RENDERERS: Readonly<
  Record<Exclude<ToolItem, ToggleTool>, (ctx: RenderContext) => ReactNode>
> = {
  link: ({ editor, assets }) => <LinkButton editor={editor} assets={assets} />,
  editImage: ({ editor, assets }) => (
    <EditImageButton editor={editor} assets={assets} />
  ),
  assetCaption: ({ editor }) => <AssetCaptionToggle editor={editor} />,
}

function hasOwnRenderer(tool: ToolItem): tool is keyof typeof TOOL_RENDERERS {
  return Object.hasOwn(TOOL_RENDERERS, tool)
}

function renderTool(tool: ToolItem, ctx: RenderContext) {
  return hasOwnRenderer(tool) ? (
    TOOL_RENDERERS[tool](ctx)
  ) : (
    <AtomToggle editor={ctx.editor} item={tool} />
  )
}

function renderEntry(entry: ToolbarLayoutEntry, ctx: RenderContext) {
  switch (entry.kind) {
    case 'tool':
      return renderTool(entry.tool, ctx)
    case 'align':
      return <TextAlignToggleGroup editor={ctx.editor} items={entry.items} />
    case 'list':
      return <ListToggleGroup editor={ctx.editor} items={entry.items} />
    case 'tags':
      return <TagSelection editor={ctx.editor} values={entry.values} />
    default:
      return <Toolbar.Separator />
  }
}

function entryKey(entry: ToolbarLayoutEntry, index: number) {
  if (entry.kind === 'tool') return entry.tool
  if (entry.kind === 'align' || entry.kind === 'list') {
    return `${entry.kind}-${entry.items.join('-')}`
  }
  return `${entry.kind}-${index}`
}

export const RichtextToolbar = memo(function RichtextToolbar({
  editor,
  singleBlock,
  features,
  assets,
  'aria-label': ariaLabel,
  className,
  variant,
  before,
  after,
}: RichtextToolbarProps) {
  const intl = useIntl()
  const layout = useMemo(
    () => toolbarLayout(editor, { singleBlock, features, assets }),
    [editor, singleBlock, features, assets],
  )

  const onToolbarClick = useCallback((e: MouseEvent) => {
    e.stopPropagation()
  }, [])

  if (!editor || (layout.length === 0 && !before && !after)) return null

  const ctx = { editor, assets }
  return (
    <Toolbar.Root
      onClick={onToolbarClick}
      aria-label={ariaLabel ?? intl.formatMessage(messages.textFormatting)}
      className={className}
      variant={variant}
    >
      {before}
      {layout.map((entry, index) => (
        <Fragment key={entryKey(entry, index)}>
          {renderEntry(entry, ctx)}
        </Fragment>
      ))}
      {after}
    </Toolbar.Root>
  )
})
