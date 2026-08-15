'use client'

import type { RefObject } from 'react'
import { useEffect } from 'react'

import type { Editor } from '@tiptap/react'

/**
 * Pointing at the menu is not leaving the editor. Across the canvas iframe the
 * browser names no `relatedTarget`, which the plugin reads as "hide" — and
 * hiding detaches the menu, taking any popup inside it. Capture phase, to beat
 * the view's own handler to the event.
 */
export function usePointerHideExemption(
  editor: Editor | null,
  elementRef: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    const element = elementRef.current
    if (!editor || !element) return
    const dom = editor.view.dom
    const controller = new AbortController()
    let pointer: AbortController | null = null

    const withhold = (event: FocusEvent) => {
      if (event.target === dom && !event.relatedTarget) event.stopPropagation()
    }

    element.addEventListener(
      'pointerenter',
      () => {
        pointer?.abort()
        pointer = new AbortController()
        dom.ownerDocument.addEventListener('blur', withhold, {
          capture: true,
          signal: pointer.signal,
        })
      },
      { signal: controller.signal },
    )
    element.addEventListener(
      'pointerleave',
      () => {
        pointer?.abort()
        pointer = null
      },
      { signal: controller.signal },
    )

    return () => {
      pointer?.abort()
      controller.abort()
    }
  }, [editor, elementRef])
}
