'use client'

import { useEffect } from 'react'

import {
  subscribe,
  unsubscribe,
} from '@rblocks/core/internal/frame/iframe-observer.js'

import { useCanvas } from './canvas-context.js'

/** Runs `onChange` whenever the camera, a frame's origin or the layout inside a frame changed; keep it stable. */
export function useCanvasChanges(onChange: () => void) {
  const { frames, store } = useCanvas()
  useEffect(() => {
    const callback = () => onChange()
    for (const frame of frames) subscribe(frame.id, callback)
    const stop = store.subscribe(callback)
    return () => {
      stop()
      for (const frame of frames) unsubscribe(frame.id, callback)
    }
  }, [frames, store, onChange])
}
