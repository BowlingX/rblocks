import { useEffect, useEffectEvent } from 'react'

/** Runs `onEscape` while `enabled`, before anything else in the page or in the window of its `frame` hears of the key. */
export function useEscape(
  enabled: boolean,
  onEscape: () => void,
  frame?: Window | null,
) {
  const escape = useEffectEvent(onEscape)
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    for (const view of new Set([window, frame ?? window])) {
      view.addEventListener(
        'keydown',
        (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          escape()
        },
        { signal: controller.signal, capture: true },
      )
    }
    return () => controller.abort()
  }, [enabled, frame])
}
