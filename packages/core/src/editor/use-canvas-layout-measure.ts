'use client'

import { useEffect, useEffectEvent, useLayoutEffect } from 'react'

import * as iframeLayoutObserver from '#frame/iframe-observer.js'

import { useEditorFrameList } from './editor-frames-context.js'

/**
 * Runs `measure` while `enabled`: before paint as the canvas frames change, and
 * once per animation frame as the layout inside them does.
 */
export function useCanvasLayoutMeasure(measure: () => void, enabled = true) {
  const frames = useEditorFrameList()
  const onLayout = useEffectEvent(measure)
  useLayoutEffect(() => {
    if (enabled) onLayout()
  }, [enabled, frames])

  const idsKey = frames.map(({ id }) => id).join('\n')
  useEffect(() => {
    if (!enabled) return
    let pending: number | null = null
    const schedule = () => {
      pending ??= requestAnimationFrame(() => {
        pending = null
        onLayout()
      })
    }
    const ids = idsKey.split('\n')
    for (const id of ids) iframeLayoutObserver.subscribe(id, schedule)
    return () => {
      for (const id of ids) iframeLayoutObserver.unsubscribe(id, schedule)
      if (pending !== null) cancelAnimationFrame(pending)
    }
  }, [enabled, idsKey])
}
