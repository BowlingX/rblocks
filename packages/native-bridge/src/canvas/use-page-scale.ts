'use client'

import { useEffect } from 'react'

import { useNativeCapability } from '#bridge'

import { cameraOf } from './camera.js'
import { useCanvas } from './canvas-context.js'
import { type CanvasStore, setPageScale } from './canvas-store.js'
import { pageScaleFor, viewportScaler } from './page-scale.js'

const RAISE_DELAY_MS = 300

function pageScaleTarget(store: CanvasStore) {
  const { transform, pageScale } = store.getState()
  return pageScaleFor(cameraOf(transform, pageScale).scale)
}

/** Follows the camera with the page scale: down within the task that zoomed out, after the store's other listeners saw the camera, and up once the camera rests. */
export function followCamera(
  store: CanvasStore,
  scaleViewport: (pageScale: number) => void,
) {
  let raise: ReturnType<typeof setTimeout> | null = null
  let following = true
  const update = (raising: boolean) => {
    if (!following) return
    const target = pageScaleTarget(store)
    const { pageScale } = store.getState()
    if (target < pageScale || (raising && target > pageScale)) {
      setPageScale(store, target)
      scaleViewport(target)
    }
  }
  const follow = () => {
    if (raise !== null) clearTimeout(raise)
    queueMicrotask(() => update(false))
    raise = setTimeout(() => {
      raise = null
      update(true)
    }, RAISE_DELAY_MS)
  }
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.transform !== previous.transform) follow()
  })
  follow()
  return () => {
    following = false
    unsubscribe()
    if (raise !== null) clearTimeout(raise)
  }
}

/** Once native announced `scale`, renders the canvas at the camera's resolution with the viewport scale, which WebKit on iOS rasterizes at. */
export function usePageScale() {
  const { store } = useCanvas()
  const scales = useNativeCapability('scale')
  useEffect(() => {
    if (!scales) return
    const viewport = viewportScaler(document)
    const stop = followCamera(store, viewport.scale)
    return () => {
      stop()
      viewport.remove()
      setPageScale(store, 1)
    }
  }, [scales, store])
}
