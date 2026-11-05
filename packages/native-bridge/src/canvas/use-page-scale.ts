'use client'

import { useEffect } from 'react'

import { debounce } from 'es-toolkit'

import { useNativeCapability } from '#bridge'

import { useCanvas } from './canvas-context.js'
import { type CanvasStore } from './canvas-store.js'
import { pageScaleFor, viewportScaler } from './page-scale.js'

const RAISE_DELAY_MS = 300

/** Follows the camera with the page scale: down within the task that zoomed out, after the store's other listeners saw the camera, and up once the camera rests. */
export function followCamera(store: CanvasStore) {
  let following = true
  const target = () => pageScaleFor(store.getState().camera.scale)
  const lower = () => {
    if (following && target() < store.getState().pageScale) {
      store.setState({ pageScale: target() })
    }
  }
  const raise = debounce(() => {
    if (target() > store.getState().pageScale) {
      store.setState({ pageScale: target() })
    }
  }, RAISE_DELAY_MS)
  const follow = () => {
    queueMicrotask(lower)
    raise()
  }
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.camera !== previous.camera) follow()
  })
  follow()
  return () => {
    following = false
    unsubscribe()
    raise.cancel()
  }
}

/** Once native announced `scale`, renders the canvas at the camera's resolution with the viewport scale, which WebKit on iOS rasterizes at. */
export function usePageScale() {
  const { store } = useCanvas()
  const scales = useNativeCapability('scale')
  useEffect(() => {
    if (!scales) return
    const viewport = viewportScaler(document)
    const stopViewport = store.subscribe((state, previous) => {
      if (state.pageScale !== previous.pageScale) {
        viewport.scale(state.pageScale)
      }
    })
    const stop = followCamera(store)
    return () => {
      stop()
      store.setState({ pageScale: 1 })
      stopViewport()
      viewport.remove()
    }
  }, [scales, store])
}
