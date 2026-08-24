'use client'

import { useMemo } from 'react'

import { flushSync } from 'react-dom'

import type { ViewportPresetId } from '#ui/viewport-presets'

import { withViewTransition } from '#utils/view-transition.js'

import type { PreviewStore } from './preview-store.js'

import { usePreviewStoreApi } from './preview-context.js'

const FRAME_TRANSITION_TYPES = ['blocks-preview-frame']

/** Store actions that morph the frame; drags and container resizes stay instant. */
export function useAnimatedPreviewActions() {
  const storeApi = usePreviewStoreApi()
  return useMemo(() => {
    const animate = (mutate: (state: PreviewStore) => void) => {
      withViewTransition(
        document,
        () => {
          flushSync(() => {
            mutate(storeApi.getState())
          })
        },
        FRAME_TRANSITION_TYPES,
      )
    }
    return {
      selectDevice: (id: ViewportPresetId) =>
        animate((state) => state.selectDevice(id)),
      nextDevice: () => animate((state) => state.nextDevice()),
      previousDevice: () => animate((state) => state.previousDevice()),
      setFullscreen: (fullscreen: boolean) =>
        animate((state) => state.setFullscreen(fullscreen)),
    }
  }, [storeApi])
}
