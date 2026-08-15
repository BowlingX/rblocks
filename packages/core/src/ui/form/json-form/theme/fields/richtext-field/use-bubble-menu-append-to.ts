'use client'

import { useEffect, useMemo, useRef } from 'react'

import { useFormPopupElement } from '#ui/popover'
import { usePortalContainer } from '#ui/theme'

/**
 * Portal target for the bubble menu, which must be the form popup or Base UI
 * treats its clicks as outside-press dismissals. Stays a function because
 * `immediatelyRender` mounts menus before the popup registers.
 */
export function useBubbleMenuAppendTo() {
  const portalContainer = usePortalContainer()
  const formPopupElement = useFormPopupElement()
  const formPopupElementRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    formPopupElementRef.current = formPopupElement
  }, [formPopupElement])

  const bubbleMenuAppendTo = useMemo(
    () =>
      portalContainer
        ? () => formPopupElementRef.current ?? portalContainer
        : null,
    [portalContainer],
  )

  return { bubbleMenuAppendTo, portalContainer }
}
