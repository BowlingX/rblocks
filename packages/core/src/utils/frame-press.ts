const FRAME_PRESS = 'rblocks:frame-press'

/** Tells the page about the presses in a frame of it, which it does not hear of itself. */
export function reportPresses(frame: Document) {
  const controller = new AbortController()
  frame.addEventListener(
    'pointerdown',
    () => document.dispatchEvent(new Event(FRAME_PRESS)),
    { capture: true, signal: controller.signal },
  )
  return () => controller.abort()
}

export function onFramePress(run: () => void) {
  document.addEventListener(FRAME_PRESS, run)
  return () => document.removeEventListener(FRAME_PRESS, run)
}
