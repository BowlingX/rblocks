'use client'

import { useMemo, useRef, useState } from 'react'

import type { AspectPresetId } from './aspect-presets.js'
import type { ImageTransform, PixelSize } from './image-transform.js'

import { ratioForPreset } from './aspect-presets.js'
import { normalizedRatio } from './crop-geometry.js'
import { displaySize } from './image-transform.js'
import { useCropDrag } from './use-crop-drag.js'
import { useTransformActions } from './use-transform-actions.js'

const SNAP_PX = 6

/** Smallest crop edge in source pixels, unless a consumer raises it. */
export const DEFAULT_MIN_CROP_SIZE = 24

export interface UseImageEditorArgs {
  intrinsicSize: PixelSize
  value: ImageTransform
  onValueChange?: (value: ImageTransform) => void
  onValueCommit?: (value: ImageTransform) => void
  presets: readonly AspectPresetId[]
  defaultPreset: AspectPresetId
  defaultGuides: boolean
  /** Smallest crop edge in source pixels. */
  minCropSize: number
  hideFocalPoint?: boolean
  disabled?: boolean
}

/** Everything the editor renders from: derived geometry, drag state and actions. */
export function useImageEditor({
  intrinsicSize,
  value,
  onValueChange,
  onValueCommit,
  presets,
  defaultPreset,
  defaultGuides,
  minCropSize,
  hideFocalPoint,
  disabled,
}: UseImageEditorArgs) {
  const rotatorRef = useRef<HTMLDivElement>(null)
  const [preset, setPreset] = useState(defaultPreset)
  const [guides, setGuides] = useState(defaultGuides)
  const [focusedControl, setFocusedControl] = useState<string | null>(null)

  const frame = useMemo(
    () => displaySize(intrinsicSize, value.rotate),
    [intrinsicSize, value.rotate],
  )
  const min = useMemo(
    () => ({ x: minCropSize / frame.width, y: minCropSize / frame.height }),
    [frame.height, frame.width, minCropSize],
  )
  const aspect = ratioForPreset(preset, frame)
  const ratio = aspect === null ? null : normalizedRatio(aspect, frame)

  const drag = useCropDrag({
    value,
    onValueChange,
    onValueCommit,
    frameRef: rotatorRef,
    ratio,
    min,
    snapPx: SNAP_PX,
    disabled,
  })

  const actions = useTransformActions({
    value,
    frame,
    presets,
    onValueChange,
    onValueCommit,
    setPreset,
  })

  const live = drag.value

  return {
    rotatorRef,
    preset,
    guides,
    setGuides,
    focusedControl,
    setFocusedControl,
    frame,
    ratio,
    drag,
    actions,
    live,
    showFocalPoint: !hideFocalPoint && live.focalMode === 'manual',
  }
}
