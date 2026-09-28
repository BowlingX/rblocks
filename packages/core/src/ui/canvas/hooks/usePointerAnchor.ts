'use client'

import { type RefObject, useEffect, useRef } from 'react'

/** The pointer's client position while it is over `elementRef`, null once it leaves. */
export function usePointerAnchor(elementRef: RefObject<HTMLElement | null>) {
  const pointerRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const element = elementRef.current
    if (!element) return
    const controller = new AbortController()
    const { signal } = controller
    element.addEventListener(
      'pointermove',
      (event) => {
        pointerRef.current = { x: event.clientX, y: event.clientY }
      },
      { signal },
    )
    element.addEventListener(
      'pointerleave',
      () => {
        pointerRef.current = null
      },
      { signal },
    )
    return () => controller.abort()
  }, [elementRef])

  return pointerRef
}
