'use client'

import { useEffect } from 'react'

import { useFrameChannel, useNativeCapability } from '#bridge'
import { projectionWith } from '#canvas/node-rects.js'

import type { FieldEditor } from './richtext-store.js'

import { measureTools, placeContent } from './content-layout.js'
import { onToolStateChange } from './tool-model.js'

function scrollOf({ view }: FieldEditor) {
  const { scrollX: x = 0, scrollY: y = 0 } =
    view.dom.ownerDocument.defaultView ?? {}
  return { x, y }
}

const layoutOf = (editor: FieldEditor) => ({
  content: placeContent(measureTools(editor), projectionWith(scrollOf(editor))),
})

/** Reports where the tables lie on the page, and its scroll to a native that asks for it. */
export function ContentLayoutReporter({ editor }: { editor: FieldEditor }) {
  const invalidate = useFrameChannel('richtext.layout', () => layoutOf(editor))
  const reportsScroll = useNativeCapability('pageScroll')
  const scrolled = useFrameChannel('richtext.scrolled', () => ({
    offset: scrollOf(editor),
  }))
  useEffect(() => {
    if (editor.isDestroyed) return
    const pageMoved = () => {
      if (reportsScroll) scrolled()
    }
    invalidate()
    pageMoved()
    const { dom } = editor.view
    const page = dom.ownerDocument
    const sizes = new ResizeObserver(invalidate)
    sizes.observe(dom)
    const onScroll = (event: Event) => {
      if (event.target === page) pageMoved()
      else invalidate()
    }
    const styles = new MutationObserver(invalidate)
    styles.observe(dom, {
      subtree: true,
      attributes: true,
      attributeFilter: ['style'],
    })
    page.addEventListener('scroll', onScroll, { capture: true, passive: true })
    const stop = onToolStateChange(editor, invalidate)
    return () => {
      stop()
      sizes.disconnect()
      styles.disconnect()
      page.removeEventListener('scroll', onScroll, { capture: true })
    }
  }, [editor, invalidate, scrolled, reportsScroll])
  return null
}
