import { clamp } from '#ui/canvas/geometry.js'

// One press should cover ground on a 4000px source without losing the ability
// to land on a specific pixel, which PageUp/PageDown and Home/End still give.
const STEP_FRACTION = 200

export const SHIFT_MULTIPLIER = 10

/** Nudge size for one arrow press, scaled to the axis so big sources stay usable. */
export function rangeStep(total: number) {
  return Math.max(1, Math.round(total / STEP_FRACTION))
}

export const ARROW_DIRECTION: Record<string, 1 | -1> = {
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
