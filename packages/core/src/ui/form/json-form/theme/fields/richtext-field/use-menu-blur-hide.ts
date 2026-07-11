'use client'

import { useEffect, useRef } from 'react'

import type { Editor } from '@tiptap/react'

import { dispatchMenuMeta, richtextMenuKeys } from '#tiptap/bubble-menu'

// The bubble-menu plugin only re-evaluates `shouldShow` on editor state
// changes, so a blur to a sibling input (e.g. another field in the same
// popover) leaves the toolbar visible. Dispatch a `hide` meta on blur to
// close it explicitly — but skip when focus is moving INTO the bubble
// menu itself (clicking a toolbar button), otherwise the click target is
// removed before the click registers.
export function useMenuBlurHide(
  editor: Editor | null,
  menuKeys: ReturnType<typeof richtextMenuKeys>,
) {
  const bubbleMenuRef = useRef<HTMLDivElement | null>(null)
  const slashMenuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!editor) return
    const onBlur = ({ event }: { event: FocusEvent }) => {
      if (editor.isDestroyed) return
      const next = event.relatedTarget as Node | null
      if (
        next &&
        (bubbleMenuRef.current?.contains(next) ||
          slashMenuRef.current?.contains(next))
      ) {
        return
      }
      dispatchMenuMeta(editor, menuKeys, 'hide')
    }
    editor.on('blur', onBlur)
    return () => {
      editor.off('blur', onBlur)
    }
  }, [editor, menuKeys])

  return { bubbleMenuRef, slashMenuRef }
}
