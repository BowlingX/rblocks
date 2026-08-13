'use client'

import { type FocusEvent, useCallback } from 'react'

import type {
  ImageTransform,
  NormPoint,
  NormRect,
  PixelSize,
} from './image-transform.js'

import { clampRectToBounds, moveFocalPoint } from './crop-geometry.js'
import { CropRanges } from './crop-ranges.js'
import { FocalControls } from './focal-controls.js'
import {
  normalizePoint,
  normalizeRect,
  pointDisplayToSource,
  pointSourceToDisplay,
  rectDisplayToSource,
  rectSourceToDisplay,
  withDisplayCrop,
} from './image-transform.js'
import styles from './styles.module.css'

interface ImageEditorControlsProps {
  value: ImageTransform
  /** Displayed image size, which a quarter turn has already swapped. */
  frame: PixelSize
  ratio: number | null
  /** Smallest crop edge in source pixels. */
  minSize: number
  showFocalPoint: boolean
  onEdit: (value: ImageTransform) => void
  /** Reports which range has focus, so the overlay can point at it. */
  onFocusChange: (control: string | null) => void
  disabled?: boolean
}

export function ImageEditorControls({
  value,
  frame,
  ratio,
  minSize,
  showFocalPoint,
  onEdit,
  onFocusChange,
  disabled,
}: ImageEditorControlsProps) {
  const handleFocus = useCallback(
    (event: FocusEvent<HTMLDivElement>) =>
      onFocusChange(event.target.dataset['control'] ?? null),
    [onFocusChange],
  )

  const handleBlur = useCallback(() => onFocusChange(null), [onFocusChange])
  const setRect = useCallback(
    (next: NormRect) => {
      onEdit(
        withDisplayCrop(
          value,
          normalizeRect(rectDisplayToSource(clampRectToBounds(next), value)),
        ),
      )
    },
    [onEdit, value],
  )

  const setPoint = useCallback(
    (next: NormPoint) => {
      onEdit({
        ...value,
        focalPoint: normalizePoint(
          moveFocalPoint({
            point: pointDisplayToSource(next, value),
            bounds: value.crop,
            snap: null,
          }),
        ),
      })
    },
    [onEdit, value],
  )

  return (
    <div
      className={styles['controls']}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <CropRanges
        rect={rectSourceToDisplay(value.crop, value)}
        frame={frame}
        ratio={ratio}
        minSize={minSize}
        onRectChange={setRect}
        disabled={disabled}
      />
      {showFocalPoint ? (
        <FocalControls
          point={pointSourceToDisplay(value.focalPoint, value)}
          frame={frame}
          onPointChange={setPoint}
          disabled={disabled}
        />
      ) : null}
    </div>
  )
}
