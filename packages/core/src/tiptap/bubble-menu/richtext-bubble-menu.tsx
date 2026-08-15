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
import { usePointerHideExemption } from './use-pointer-hide-exemption.js'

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
   * Where the menu is appended. Pass `usePortalContainer()` for theme scope;
   * `null` means no override, so that value passes through cleanly.
   */
  appendTo?: ReactBubbleMenuProps['appendTo'] | null
  ref?: Ref<HTMLDivElement>
}

/**
 * Selection-following formatting menu for a TipTap editor. `appendTo` and
 * `getReferencedVirtualElement` let the in-canvas editor render it in the
 * parent document with translated coordinates.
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
  usePointerHideExemption(editor, elementRef)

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
