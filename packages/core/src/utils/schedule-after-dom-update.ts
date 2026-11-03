/** Runs `callback` after the next animation frame and returns its cancellation. */
export function scheduleAfterDomUpdate(callback: () => void) {
  const id = requestAnimationFrame(callback)
  return () => cancelAnimationFrame(id)
}
