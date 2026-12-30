import { useEffect } from 'react'

import type { Editor } from '@tiptap/core'

import { onEditorView } from '#tiptap/extensions/on-editor-view.js'
import { scheduleAfterDomUpdate } from '#utils/schedule-after-dom-update.js'

import { dispatchMenuMeta, type RichtextMenuKeys } from './menu-keys.js'

/** Keeps the menus at their text as something in the editor scrolls, such as a wide table, or in `around`. */
export function useMenusFollowScroll(
  editor: Editor | null,
  keys: RichtextMenuKeys,
  around?: HTMLElement | null,
) {
  useEffect(() => {
    if (!editor) return
    return onEditorView(editor, (dom) => {
      const scrolled = around ?? dom
      let cancel: (() => void) | null = null
      const follow = () => {
        cancel?.()
        cancel = scheduleAfterDomUpdate(() =>
          dispatchMenuMeta(editor, keys, 'updatePosition'),
        )
      }
      scrolled.addEventListener('scroll', follow, {
        capture: true,
        passive: true,
      })
      return () => {
        cancel?.()
        scrolled.removeEventListener('scroll', follow, { capture: true })
      }
    })
  }, [editor, keys, around])
}
