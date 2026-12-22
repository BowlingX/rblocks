import { useEffect, useEffectEvent } from 'react'

/** Calls `update` on mount and once per frame while the page scrolls or changes size. */
export function useScrollFrame(update: (reducedMotion: boolean) => void) {
  const handleFrame = useEffectEvent(update)

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const controller = new AbortController()
    let request: number | null = null

    const schedule = () => {
      request ??= requestAnimationFrame(() => {
        request = null
        handleFrame(reducedMotion.matches)
      })
    }

    const { signal } = controller
    window.addEventListener('scroll', schedule, { passive: true, signal })
    window.addEventListener('resize', schedule, { signal })
    reducedMotion.addEventListener('change', schedule, { signal })
    schedule()
    return () => {
      controller.abort()
      if (request !== null) cancelAnimationFrame(request)
    }
  }, [])
}
