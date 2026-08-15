'use client'

import { type ComponentProps, type Ref, useMemo, useRef } from 'react'

import type { Editor } from '@tiptap/core'

import { BubbleMenu } from '@tiptap/react/menus'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  SingleBlockConfig,
} from '#schema'

import { RichtextToolbar } from '#tiptap/toolbar'
import { mergeRefs } from '#utils/merge-refs.js'

import { BubbleMenuElementProvider } from './bubble-menu-element-context.js'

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
  assets?: RichTextAssetsMeta | null
  /**
   * DOM element (or factory) the menu is appended to. Pass
   * `usePortalContainer()` so the toolbar inherits theme scope and
   * design tokens. `null` is accepted (and treated as "no override")
   * to make the common `usePortalContainer()` value pass through cleanly.
   */
  appendTo?: ReactBubbleMenuProps['appendTo'] | null
  ref?: Ref<HTMLDivElement>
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
export function RichtextBubbleMenu({
  editor,
  singleBlock,
  features,
  assets,
  appendTo,
  getReferencedVirtualElement,
  shouldShow,
  pluginKey,
  options,
  className,
  ref,
}: RichtextBubbleMenuProps) {
  const elementRef = useRef<HTMLDivElement | null>(null)
  // Assignment only: `BubbleMenu` calls this from its render body, where a
  // state update would be an error.
  const setElement = useMemo(() => mergeRefs(elementRef, ref), [ref])

  if (!editor) return null

  return (
    <BubbleMenu
      ref={setElement}
      editor={editor}
      appendTo={appendTo ?? undefined}
      getReferencedVirtualElement={getReferencedVirtualElement}
      shouldShow={shouldShow}
      pluginKey={pluginKey}
      options={options}
      className={className}
    >
      <BubbleMenuElementProvider elementRef={elementRef}>
        <RichtextToolbar
          editor={editor}
          singleBlock={singleBlock}
          features={features}
          assets={assets}
        />
      </BubbleMenuElementProvider>
    </BubbleMenu>
  )
}
