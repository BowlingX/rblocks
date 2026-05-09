'use client'

import { type ComponentProps, forwardRef } from 'react'

import type { Editor } from '@tiptap/core'

import { BubbleMenu } from '@tiptap/react/menus'

import type { RichTextFieldMeta, SingleBlockConfig } from '#schema'

import { RichtextToolbar } from '#tiptap/toolbar'

type ReactBubbleMenuProps = ComponentProps<typeof BubbleMenu>

interface RichtextBubbleMenuProps extends Pick<
  ReactBubbleMenuProps,
  | 'getReferencedVirtualElement'
  | 'shouldShow'
  | 'pluginKey'
  | 'options'
  | 'className'
> {
  editor: Editor | null
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  /**
   * DOM element (or factory) the menu is appended to. Pass
   * `usePortalContainer()` so the toolbar inherits theme scope and
   * design tokens. `null` is accepted (and treated as "no override")
   * to make the common `usePortalContainer()` value pass through cleanly.
   */
  appendTo?: ReactBubbleMenuProps['appendTo'] | null
}

/**
 * Selection-following formatting menu for a TipTap editor.
 *
 * Wraps `@tiptap/react/menus` `BubbleMenu` and renders our
 * capability-driven `RichtextToolbar` inside it. For most call sites the
 * defaults are correct; the `appendTo` and `getReferencedVirtualElement`
 * props exist so the in-canvas editor can render the menu in the parent
 * document with translated coordinates.
 */
export const RichtextBubbleMenu = forwardRef<
  HTMLDivElement,
  RichtextBubbleMenuProps
>(function RichtextBubbleMenu(
  {
    editor,
    singleBlock,
    features,
    appendTo,
    getReferencedVirtualElement,
    shouldShow,
    pluginKey,
    options,
    className,
  },
  ref,
) {
  if (!editor) return null

  return (
    <BubbleMenu
      ref={ref}
      editor={editor}
      appendTo={appendTo ?? undefined}
      getReferencedVirtualElement={getReferencedVirtualElement}
      shouldShow={shouldShow}
      pluginKey={pluginKey}
      options={options}
      className={className}
    >
      <RichtextToolbar
        editor={editor}
        singleBlock={singleBlock}
        features={features}
      />
    </BubbleMenu>
  )
})
