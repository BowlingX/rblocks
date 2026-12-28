import { useEffect, useEffectEvent } from 'react'

/** Runs `onEscape` while `enabled`, before anything else hears of the key. */
export function useEscape(enabled: boolean, onEscape: () => void) {
  const escape = useEffectEvent(onEscape)
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        escape()
      },
      { signal: controller.signal, capture: true },
    )
    return () => controller.abort()
  }, [enabled])
}
