'use client'

import type { RefObject } from 'react'
import { useEffect } from 'react'

import type { Editor } from '@tiptap/react'

import { onEditorView } from '#tiptap/extensions/on-editor-view.js'

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]'

/** The plugin makes the menu itself focusable, so a press beside its controls would take the caret. */
function keepFocus(event: MouseEvent) {
  const target = event.target as Element
  if (target.closest(FOCUSABLE) === event.currentTarget) event.preventDefault()
}

function exemptPointer(dom: HTMLElement, element: HTMLElement) {
  const controller = new AbortController()
  let pointer: AbortController | null = null

  const withhold = (event: FocusEvent) => {
    if (event.target === dom && !event.relatedTarget) event.stopPropagation()
  }

  element.addEventListener('mousedown', keepFocus, {
    signal: controller.signal,
  })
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
  controller.signal.addEventListener('abort', () => pointer?.abort())
  return controller
}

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
    return onEditorView(editor, (dom) => {
      const controller = exemptPointer(dom, element)
      return () => controller.abort()
    })
  }, [editor, elementRef])
}
