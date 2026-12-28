'use client'

import { useCallback, useLayoutEffect, useRef, useState } from 'react'

import { getOrCreate } from '#utils/get-or-create.js'
import { reuseUnchanged } from '#utils/reuse-unchanged.js'

import type { FrameSurface } from '../frame-surface.js'

import { useEditorStoreApi } from '../editor-store-context.js'
import { useCanvasLayoutMeasure } from '../use-canvas-layout-measure.js'
import { placePointer } from './pointer-anchor.js'
import { pointerKey, type RemotePointer } from './pointer-presence.js'

/** A remote pointer where this canvas shows it, in its content pixels. */
export type PlacedPointer = Pick<
  RemotePointer,
  'clientId' | 'name' | 'color' | 'x' | 'y'
>

const NOTHING_PLACED: PlacedPointer[] = []

function placedOn(
  surface: FrameSurface,
  { clientId, name, color, ...anchor }: RemotePointer,
): PlacedPointer | null {
  const point = placePointer(surface, anchor)
  return point && { clientId, name, color, ...point }
}

/** Places `pointers` on the canvas, again whenever the frames or the layout in one change; one this canvas has no place for is left out. */
export function usePlacedPointers(pointers: RemotePointer[]) {
  const store = useEditorStoreApi()
  const known = useRef(new WeakMap<RemotePointer, PlacedPointer | null>())
  const [placed, setPlaced] = useState(NOTHING_PLACED)

  const place = useCallback(() => {
    const surface = store.getState()
    const next = pointers.flatMap(
      (pointer) =>
        getOrCreate(known.current, pointer, () => placedOn(surface, pointer)) ??
        [],
    )
    setPlaced((previous) => reuseUnchanged(previous, next, pointerKey))
  }, [store, pointers])
  const placeAnew = useCallback(() => {
    known.current = new WeakMap()
    place()
  }, [place])

  useLayoutEffect(place, [place])
  useCanvasLayoutMeasure(placeAnew, pointers.length > 0)

  return placed
}
