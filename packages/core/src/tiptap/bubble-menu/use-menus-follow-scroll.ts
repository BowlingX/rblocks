import { useEffect } from 'react'

import type { Editor } from '@tiptap/core'

import { onEditorView } from '#tiptap/extensions/on-editor-view.js'
import { scheduleAfterDomUpdate } from '#utils/schedule-after-dom-update.js'

import { dispatchMenuMeta, type RichtextMenuKeys } from './menu-keys.js'

/** Keeps the menus at their text as something in the editor scrolls, such as a wide table. */
export function useMenusFollowScroll(
  editor: Editor | null,
  keys: RichtextMenuKeys,
) {
  useEffect(() => {
    if (!editor) return
    return onEditorView(editor, (dom) => {
      let cancel: (() => void) | null = null
      const follow = () => {
        cancel?.()
        cancel = scheduleAfterDomUpdate(() =>
          dispatchMenuMeta(editor, keys, 'updatePosition'),
        )
      }
      dom.addEventListener('scroll', follow, { capture: true, passive: true })
      return () => {
        cancel?.()
        dom.removeEventListener('scroll', follow, { capture: true })
      }
    })
  }, [editor, keys])
}
