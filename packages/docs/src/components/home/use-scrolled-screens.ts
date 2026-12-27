import { type RefObject, useEffect, useEffectEvent } from 'react'

import { clamp } from '@rblocks/core/internal/ui/canvas/geometry.js'

import { createSpring } from './spring'

/** Calls `update` with how many screens a pinned panel has been scrolled through its track, up to `end` or else the end of the track. That follows the scroll position like a spring: Safari reports it in every seventh frame only while its bars move. */
export function useScrolledScreens(
  panelRef: RefObject<HTMLElement | null>,
  end: number | undefined,
  update: (screens: number, reducedMotion: boolean, last: number) => void,
) {
  const handleUpdate = useEffectEvent(update)

  useEffect(() => {
    const panel = panelRef.current
    const track = panel?.parentElement
    if (!panel || !track) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const controller = new AbortController()
    const spring = createSpring()
    let start = 0
    let screen = 1
    let last = 0
    let shown: number | null = null
    let request: number | null = null

    const showFrame = (time: number) => {
      request = null
      const target = clamp((window.scrollY - start) / screen, 0, last)
      const position = spring.step(target, time)
      if (position !== shown)
        handleUpdate(position, reducedMotion.matches, last)
      shown = position
      if (position !== target) schedule()
    }
    const schedule = () => {
      request ??= requestAnimationFrame(showFrame)
    }
    const restart = () => {
      start = track.getBoundingClientRect().top + window.scrollY
      screen = panel.offsetHeight
      last = end ?? track.offsetHeight / screen - 1
      shown = null
      spring.reset()
      schedule()
    }

    const { signal } = controller
    window.addEventListener('scroll', schedule, { passive: true, signal })
    reducedMotion.addEventListener('change', restart, { signal })
    const observer = new ResizeObserver(restart)
    observer.observe(document.body)
    return () => {
      controller.abort()
      observer.disconnect()
      if (request !== null) cancelAnimationFrame(request)
    }
  }, [panelRef, end])
}
