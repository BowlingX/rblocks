'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import type { NormRect, PixelSize } from './image-transform.js'

import { messages } from './image-editor.lang.js'
import { PixelRange } from './pixel-range.js'

interface CropRangesProps {
  /** Crop rect in display space. */
  rect: NormRect
  /** Displayed image size in pixels. */
  frame: PixelSize
  ratio: number | null
  /** Smallest crop edge in source pixels. */
  minSize: number
  onRectChange: (rect: NormRect) => void
  disabled?: boolean
}

export function CropRanges({
  rect,
  frame,
  ratio,
  minSize,
  onRectChange,
  disabled,
}: CropRangesProps) {
  const intl = useIntl()

  const setX = useCallback(
    (px: number) => onRectChange({ ...rect, x: px / frame.width }),
    [frame.width, onRectChange, rect],
  )

  const setY = useCallback(
    (px: number) => onRectChange({ ...rect, y: px / frame.height }),
    [frame.height, onRectChange, rect],
  )

  const setWidth = useCallback(
    (px: number) => {
      const width = px / frame.width
      onRectChange({
        ...rect,
        width,
        height: ratio ? width / ratio : rect.height,
      })
    },
    [frame.width, onRectChange, ratio, rect],
  )

  const setHeight = useCallback(
    (px: number) => {
      const height = px / frame.height
      onRectChange({
        ...rect,
        height,
        width: ratio ? height * ratio : rect.width,
      })
    },
    [frame.height, onRectChange, ratio, rect],
  )

  return (
    <fieldset aria-label={intl.formatMessage(messages.cropRegion)}>
      <PixelRange
        label={intl.formatMessage(messages.cropX)}
        control="x"
        value={rect.x * frame.width}
        max={(1 - rect.width) * frame.width}
        total={frame.width}
        onValueChange={setX}
        disabled={disabled}
      />
      <PixelRange
        label={intl.formatMessage(messages.cropY)}
        control="y"
        value={rect.y * frame.height}
        max={(1 - rect.height) * frame.height}
        total={frame.height}
        onValueChange={setY}
        disabled={disabled}
      />
      <PixelRange
        label={intl.formatMessage(messages.cropWidth)}
        control="width"
        min={minSize}
        value={rect.width * frame.width}
        max={frame.width}
        total={frame.width}
        onValueChange={setWidth}
        disabled={disabled}
      />
      <PixelRange
        label={intl.formatMessage(messages.cropHeight)}
        control="height"
        min={minSize}
        value={rect.height * frame.height}
        max={frame.height}
        total={frame.height}
        onValueChange={setHeight}
        disabled={disabled}
      />
    </fieldset>
  )
}
