import { clamp } from '@rblocks/core/internal/ui/canvas/geometry.js'

/** Slows a movement that follows the scroll down before it rests; a spring only smooths the scrolling, not the end of the way. */
export function easeOut(progress: number) {
  return 1 - (1 - clamp(progress, 0, 1)) ** 3
}
