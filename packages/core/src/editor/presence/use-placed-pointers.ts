'use client'

import { useCallback, useLayoutEffect, useMemo, useState } from 'react'

import { useEditorFrameList } from '../editor-frames-context.js'
import { useEditorStoreApi } from '../editor-store-context.js'
import { useIframeLayoutMeasure } from '../use-iframe-layout-measure.js'
import { placePointer } from './pointer-anchor.js'
import { type RemotePointer, reuseRemotePointers } from './pointer-presence.js'

/** A remote pointer where this canvas shows it, in its content pixels. */
export type PlacedPointer = Pick<
  RemotePointer,
  'clientId' | 'name' | 'color' | 'x' | 'y'
>

const NOTHING_PLACED: PlacedPointer[] = []

/** Places `pointers` on the canvas, again whenever the frames or the layout in one change; one this canvas has no place for is left out. */
export function usePlacedPointers(pointers: RemotePointer[]) {
  const store = useEditorStoreApi()
  const frames = useEditorFrameList()
  const frameIds = useMemo(() => frames.map(({ id }) => id), [frames])
  const [placed, setPlaced] = useState(NOTHING_PLACED)

  const place = useCallback(() => {
    const surface = store.getState()
    const next = pointers.flatMap(({ clientId, name, color, ...anchor }) => {
      const point = placePointer(surface, anchor)
      return point ? [{ clientId, name, color, ...point }] : []
    })
    setPlaced((previous) => reuseRemotePointers(previous, next))
  }, [store, pointers])

  useLayoutEffect(place, [place, frames])
  useIframeLayoutMeasure(frameIds, place, pointers.length > 0)

  return placed
}
