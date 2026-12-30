import { useEffect, useEffectEvent } from 'react'

import type { Editor } from '@tiptap/core'

import { tableScroller } from '#tiptap/table'

import { clientPoint, type ContentLayout } from './use-content-screen.js'

/** Hands a wheel over the controls of a table on to the table, which they cover. */
export function useWheelThrough(
  editor: Editor,
  layer: HTMLElement | null,
  layout: ContentLayout | null,
) {
  const pass = useEffectEvent((event: WheelEvent) => {
    const table = layout?.hover.table ?? null
    const scroller = table === null ? null : tableScroller(editor, table)
    if (!layer || !scroller) return
    const { deltaX, deltaY, deltaMode, ctrlKey, metaKey } = event
    const { x, y } = clientPoint(editor, layer, event)
    const isFree = scroller.dispatchEvent(
      new WheelEvent('wheel', {
        deltaX,
        deltaY,
        deltaMode,
        ctrlKey,
        metaKey,
        clientX: x,
        clientY: y,
        bubbles: true,
        cancelable: true,
      }),
    )
    event.stopPropagation()
    if (isFree && Math.abs(deltaX) <= Math.abs(deltaY)) return
    event.preventDefault()
    if (isFree) scroller.scrollLeft += deltaX
  })

  useEffect(() => {
    if (!layer) return
    const onWheel = (event: WheelEvent) => pass(event)
    layer.addEventListener('wheel', onWheel, { passive: false })
    return () => layer.removeEventListener('wheel', onWheel)
  }, [layer])
}
