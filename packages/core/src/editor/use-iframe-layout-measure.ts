'use client'

import { useCallback, useEffect, useRef } from 'react'

import * as iframeLayoutObserver from '#frame/iframe-observer.js'

/**
 * Runs `measure` on the layout streams of the given iframes, coalescing
 * notification bursts into one call per animation frame.
 */
export function useIframeLayoutMeasure(
  ids: readonly string[],
  measure: () => void,
  enabled = true,
) {
  const pendingRef = useRef<number | null>(null)
  const scheduleMeasure = useCallback(() => {
    if (pendingRef.current !== null) return
    pendingRef.current = requestAnimationFrame(() => {
      pendingRef.current = null
      measure()
    })
  }, [measure])

  // Keyed on id content, so callers may pass a fresh array every render.
  const idsKey = ids.join('\n')
  useEffect(() => {
    if (!enabled) return
    const list = idsKey ? idsKey.split('\n') : []
    for (const id of list) iframeLayoutObserver.subscribe(id, scheduleMeasure)
    return () => {
      for (const id of list) {
        iframeLayoutObserver.unsubscribe(id, scheduleMeasure)
      }
      if (pendingRef.current !== null) {
        cancelAnimationFrame(pendingRef.current)
        pendingRef.current = null
      }
    }
  }, [enabled, idsKey, scheduleMeasure])
}
