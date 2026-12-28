'use client'

import { useEffect } from 'react'

import {
  type LayoutSubscription,
  subscribe,
  unsubscribe,
} from '@rblocks/core/internal/frame/iframe-observer.js'

import { useCanvas } from './canvas-context.js'
import { whenChanged } from './when-changed.js'

/** Runs `onMove` whenever a frame's origin changes; keep it stable. */
export function useFrameMoves(onMove: () => void) {
  const { store } = useCanvas()
  useEffect(
    () => whenChanged(store, (state) => state.origins, onMove),
    [store, onMove],
  )
}

/** Runs `onLayout` with a frame whose layout inside changed, in the animation frame the frame's observer measures in, also after attribute changes with `attributes`, which `attributesOnly` tells of; keep it stable. */
export function useFrameLayoutChanges(
  onLayout: (frameId: string, attributesOnly: boolean) => void,
  { attributes = false }: Pick<LayoutSubscription, 'attributes'> = {},
) {
  const { frames } = useCanvas()
  useEffect(() => {
    const callbacks = frames.map(({ id }) => {
      const callback = (_domChanged: boolean, attributesOnly: boolean) =>
        onLayout(id, attributesOnly)
      subscribe(id, callback, { attributes })
      return [id, callback] as const
    })
    return () => {
      for (const [id, callback] of callbacks) unsubscribe(id, callback)
    }
  }, [frames, onLayout, attributes])
}
