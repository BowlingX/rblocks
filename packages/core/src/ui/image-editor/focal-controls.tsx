'use client'

import { type KeyboardEvent, useCallback, useRef, useState } from 'react'

import { useIntl } from 'react-intl'

import { clamp } from '#ui/canvas/geometry.js'

import type { NormPoint, PixelSize } from './image-transform.js'

import { messages } from './image-editor.lang.js'
import { SHIFT_MULTIPLIER, rangeStep } from './pixel-range-step.js'
import { PixelRange } from './pixel-range.js'

// Screen axes, not value axes: pressing up must move the marker up, which is a
// decrease on an image's y axis.
const ARROW_NUDGE: Record<string, NormPoint> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
}

function nudgeAxis(
  current: number,
  direction: number,
  size: number,
  event: KeyboardEvent<HTMLInputElement>,
) {
  const scale = event.shiftKey ? SHIFT_MULTIPLIER : 1
  return clamp(current + direction * rangeStep(size) * scale, 0, size)
}

interface FocalControlsProps {
  /** Focal point in display space. */
  point: NormPoint
  frame: PixelSize
  onPointChange: (point: NormPoint) => void
  disabled?: boolean
}

/**
 * One 2D control, split into two ranges for assistive tech: every arrow key
 * works from either range, and focus follows the axis it moves.
 */
export function FocalControls({
  point,
  frame,
  onPointChange,
  disabled,
}: FocalControlsProps) {
  const intl = useIntl()
  const xRef = useRef<HTMLInputElement>(null)
  const yRef = useRef<HTMLInputElement>(null)
  // Roving tab stop: the pair is one control, so Tab enters and leaves it once.
  const [activeAxis, setActiveAxis] = useState<'x' | 'y'>('x')

  const setX = useCallback(
    (px: number) => onPointChange({ ...point, x: px / frame.width }),
    [frame.width, onPointChange, point],
  )

  const setY = useCallback(
    (px: number) => onPointChange({ ...point, y: px / frame.height }),
    [frame.height, onPointChange, point],
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      const nudge = ARROW_NUDGE[event.key]
      if (!nudge) return
      event.preventDefault()
      const axis =
        nudge.x === 0
          ? {
              size: frame.height,
              step: nudge.y,
              at: point.y,
              ref: yRef,
              set: setY,
            }
          : {
              size: frame.width,
              step: nudge.x,
              at: point.x,
              ref: xRef,
              set: setX,
            }
      setActiveAxis(nudge.x === 0 ? 'y' : 'x')
      axis.ref.current?.focus()
      axis.set(nudgeAxis(axis.at * axis.size, axis.step, axis.size, event))
    },
    [frame.height, frame.width, point.x, point.y, setX, setY],
  )

  return (
    <fieldset aria-label={intl.formatMessage(messages.focalPoint)}>
      <PixelRange
        label={intl.formatMessage(messages.focalX)}
        control="focalX"
        ref={xRef}
        value={point.x * frame.width}
        max={frame.width}
        total={frame.width}
        onValueChange={setX}
        onKeyDown={handleKeyDown}
        tabIndex={activeAxis === 'x' ? 0 : -1}
        disabled={disabled}
      />
      <PixelRange
        label={intl.formatMessage(messages.focalY)}
        control="focalY"
        ref={yRef}
        value={point.y * frame.height}
        max={frame.height}
        total={frame.height}
        onValueChange={setY}
        onKeyDown={handleKeyDown}
        tabIndex={activeAxis === 'y' ? 0 : -1}
        disabled={disabled}
      />
    </fieldset>
  )
}
