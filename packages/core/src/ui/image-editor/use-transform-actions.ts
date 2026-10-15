'use client'

import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
} from 'react'

import type { AspectPresetId } from './aspect-presets.js'
import type { FocalMode, ImageTransform, PixelSize } from './image-transform.js'

import {
  fallbackPreset,
  ratioForPreset,
  transposePreset,
} from './aspect-presets.js'
import { fitRectToRatio, normalizedRatio } from './crop-geometry.js'
import {
  DEFAULT_IMAGE_TRANSFORM,
  flipTransform,
  normalizeRect,
  rectDisplayToSource,
  rectSourceToDisplay,
  rotateTransform,
} from './image-transform.js'

export interface UseTransformActionsArgs {
  value: ImageTransform
  /** Displayed image size, which a quarter turn has already swapped. */
  frame: PixelSize
  presets: readonly AspectPresetId[]
  onValueChange?: (value: ImageTransform) => void
  onValueCommit?: (value: ImageTransform) => void
  setPreset: Dispatch<SetStateAction<AspectPresetId>>
}

/**
 * Toolbar actions with a stable identity, so a crop drag rewriting `value`
 * every frame cannot invalidate the memoized toolbar.
 */
export function useTransformActions({
  value,
  frame,
  presets,
  onValueChange,
  onValueCommit,
  setPreset,
}: UseTransformActionsArgs) {
  const latest = useRef({
    value,
    frame,
    presets,
    onValueChange,
    onValueCommit,
  })
  useEffect(() => {
    latest.current = { value, frame, presets, onValueChange, onValueCommit }
  })

  const emit = useCallback((next: ImageTransform) => {
    latest.current.onValueChange?.(next)
    latest.current.onValueCommit?.(next)
  }, [])

  const selectPreset = useCallback(
    (next: AspectPresetId) => {
      setPreset(next)
      const { value: current, frame: box } = latest.current
      const aspect = ratioForPreset(next, box)
      if (aspect === null) return
      const fitted = fitRectToRatio(
        rectSourceToDisplay(current.crop, current),
        normalizedRatio(aspect, box),
      )
      emit({
        ...current,
        crop: normalizeRect(rectDisplayToSource(fitted, current)),
      })
    },
    [emit, setPreset],
  )

  const rotate = useCallback(
    (direction: 1 | -1) => {
      setPreset((current) => transposePreset(current, latest.current.presets))
      emit(rotateTransform(latest.current.value, direction))
    },
    [emit, setPreset],
  )

  const flip = useCallback(
    (axis: 'x' | 'y') => emit(flipTransform(latest.current.value, axis)),
    [emit],
  )

  const setFocalMode = useCallback(
    (focalMode: FocalMode) => emit({ ...latest.current.value, focalMode }),
    [emit],
  )

  const reset = useCallback(() => {
    setPreset(fallbackPreset(latest.current.presets))
    emit(DEFAULT_IMAGE_TRANSFORM)
  }, [emit, setPreset])

  return { emit, selectPreset, rotate, flip, reset, setFocalMode }
}
