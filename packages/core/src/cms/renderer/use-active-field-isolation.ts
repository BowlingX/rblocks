'use client'

import { useEffect, useEffectEvent } from 'react'

import type { Editor } from '@tiptap/react'

function swallow(event: Event) {
  event.preventDefault()
  event.stopPropagation()
}

/** While the field is active, clicks on its node stay inside it, Tab never leaves it and Escape calls `onExit`. */
export function useActiveFieldIsolation(
  editor: Editor | null,
  active: boolean,
  onExit: (() => void) | undefined,
) {
  const exit = useEffectEvent(() => onExit?.())
  useEffect(() => {
    if (!active || !editor || editor.isDestroyed) return
    const controller = new AbortController()
    const { signal } = controller
    const fieldNode = editor.view.dom.closest('[data-richtext-field]')
    fieldNode?.parentElement?.addEventListener('click', swallow, { signal })
    editor.view.dom.ownerDocument.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Tab') event.preventDefault()
        if (event.key !== 'Escape') return
        event.preventDefault()
        exit()
      },
      { signal },
    )
    return () => controller.abort()
  }, [active, editor])
}
