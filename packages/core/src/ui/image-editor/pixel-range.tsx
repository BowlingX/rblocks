'use client'

import {
  type ChangeEvent,
  type KeyboardEvent,
  type Ref,
  useCallback,
} from 'react'

import { useIntl } from 'react-intl'

import { clamp } from '#ui/canvas/geometry.js'
import { VisuallyHidden } from '#ui/visually-hidden'

import { messages } from './image-editor.lang.js'
import styles from './styles.module.css'

// One press should cover ground on a 4000px source without losing the ability
// to land on a specific pixel, which PageUp/PageDown and Home/End still give.
const STEP_FRACTION = 200

export const SHIFT_MULTIPLIER = 10

/** Nudge size for one arrow press, scaled to the axis so big sources stay usable. */
export function rangeStep(total: number) {
  return Math.max(1, Math.round(total / STEP_FRACTION))
}

const ARROW_DIRECTION: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
}

/** The coarse value a shift-arrow lands on, or null when the key is not one. */
export function shiftNudge(
  key: string,
  shiftKey: boolean,
  value: number,
  step: number,
  bounds: { lower: number; upper: number },
) {
  const direction = ARROW_DIRECTION[key]
  if (!direction || !shiftKey) return null
  return clamp(
    value + direction * step * SHIFT_MULTIPLIER,
    bounds.lower,
    bounds.upper,
  )
}

interface PixelRangeProps {
  label: string
  /** Smallest value the control may reach, in the same pixels as `value`. */
  min?: number
  /** Names the geometry this range drives, so the overlay can highlight it. */
  control: string
  ref?: Ref<HTMLInputElement>
  value: number
  max: number
  /** Full extent of the axis, for the percentage in `aria-valuetext`. */
  total: number
  onValueChange: (value: number) => void
  /** Runs before the built-in shift handling; call `preventDefault` to replace it. */
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void
  /** Set to -1 to keep a grouped range reachable without giving it a tab stop. */
  tabIndex?: number
  disabled?: boolean
}

/** A keyboard-operable range in source pixels, paired with a pointer affordance. */
export function PixelRange({
  label,
  min = 0,
  control,
  ref,
  value,
  max,
  total,
  onValueChange,
  onKeyDown,
  tabIndex,
  disabled,
}: PixelRangeProps) {
  const intl = useIntl()
  const step = rangeStep(total)
  // A range snaps its value to `min + n * step`, so the floor has to sit on the
  // step grid or every reported value drifts by the remainder.
  const lower = Math.ceil(Math.round(min) / step) * step
  const upper = Math.max(lower + step, Math.round(max))

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) =>
      onValueChange(Number(event.target.value)),
    [onValueChange],
  )

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(event)
      if (event.defaultPrevented) return
      const next = shiftNudge(event.key, event.shiftKey, value, step, {
        lower,
        upper,
      })
      if (next === null) return
      event.preventDefault()
      onValueChange(next)
    },
    [lower, onKeyDown, onValueChange, step, upper, value],
  )

  const input = (
    <input
      ref={ref}
      type="range"
      className={styles['range']}
      data-control={control}
      min={lower}
      max={upper}
      step={step}
      value={Math.round(value)}
      aria-label={label}
      tabIndex={tabIndex}
      aria-valuetext={intl.formatMessage(messages.pixelValue, {
        px: Math.round(value),
        percent: total > 0 ? Math.round((value / total) * 100) : 0,
      })}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      disabled={disabled}
    />
  )
  return <VisuallyHidden render={input} />
}
