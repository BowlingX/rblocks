export const INTERVAL_SECONDS = { min: 1, max: 60 }

/** Keeps a stored autoplay interval within the field's bounds, even when it was written past their validation. */
export function clampInterval(seconds: number) {
  return Math.min(Math.max(seconds, INTERVAL_SECONDS.min), INTERVAL_SECONDS.max)
}
