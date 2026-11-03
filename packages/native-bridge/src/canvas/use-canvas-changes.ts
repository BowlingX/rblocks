'use client'

import { useEffect } from 'react'

import {
  subscribe,
  unsubscribe,
} from '@rblocks/core/internal/frame/iframe-observer.js'

import { useCanvas } from './canvas-context.js'

/** Runs `onLayout` with a frame whose layout inside changed, in the animation frame the frame's observer measures in; keep it stable. */
export function useFrameLayoutChanges(onLayout: (frameId: string) => void) {
  const { frames } = useCanvas()
  useEffect(() => {
    const callbacks = frames.map(({ id }) => {
      const callback = () => onLayout(id)
      subscribe(id, callback)
      return [id, callback] as const
    })
    return () => {
      for (const [id, callback] of callbacks) unsubscribe(id, callback)
    }
  }, [frames, onLayout])
}
