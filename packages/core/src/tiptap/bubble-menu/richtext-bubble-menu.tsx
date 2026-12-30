'use client'

import {
  type ComponentProps,
  type Ref,
  useCallback,
  useMemo,
  useRef,
} from 'react'

import type { Editor } from '@tiptap/core'

import { NodeSelection } from '@tiptap/pm/state'
import { CellSelection } from '@tiptap/pm/tables'
import { BubbleMenu } from '@tiptap/react/menus'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextTablesMeta,
  SingleBlockConfig,
} from '#schema'

import { TableMenuButton, useIsInTable } from '#tiptap/content-controls'
import { RichtextToolbar } from '#tiptap/toolbar'
import { mergeRefs } from '#utils/merge-refs.js'

import { BubbleMenuElementProvider } from './bubble-menu-element-context.js'
import {
  menuReference,
  type ProjectRect,
  selectionRect,
} from './menu-reference.js'
import { usePointerHideExemption } from './use-pointer-hide-exemption.js'

/** Clears the handles at the edges of a table. */
const CELLS_MARGIN = 8

type ReactBubbleMenuProps = ComponentProps<typeof BubbleMenu>

interface RichtextBubbleMenuProps extends Pick<
  ReactBubbleMenuProps,
  'shouldShow' | 'pluginKey' | 'options' | 'className'
> {
  editor: Editor | null
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
  tables?: RichTextTablesMeta | null
  /**
   * Where the menu is appended. Pass `usePortalContainer()` for theme scope;
   * `null` means no override, so that value passes through cleanly.
   */
  appendTo?: ReactBubbleMenuProps['appendTo'] | null
  /** For an editor in another document than the menu. */
  projectRect?: ProjectRect
  ref?: Ref<HTMLDivElement>
}

/**
 * Selection-following formatting menu for a TipTap editor. `appendTo` and
 * `projectRect` let the in-canvas editor render it in the parent document.
 */
export function RichtextBubbleMenu({
  editor,
  singleBlock,
  features,
  assets,
  tables,
  appendTo,
  projectRect,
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
  const isInTable = useIsInTable(editor)

  const getReferencedVirtualElement = useCallback(() => {
    if (!editor || editor.isDestroyed) return null
    const { selection } = editor.state
    // The plugin knows the element of a node, but only in its own document.
    if (!projectRect && selection instanceof NodeSelection) return null
    const margin = selection instanceof CellSelection ? CELLS_MARGIN : 0
    return menuReference(() => selectionRect(editor), projectRect, margin)
  }, [editor, projectRect])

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
          after={
            isInTable && <TableMenuButton editor={editor} tables={tables} />
          }
        />
      </BubbleMenuElementProvider>
    </BubbleMenu>
  )
}
