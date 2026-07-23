import { useEffect } from 'react'

import type { UseEmblaCarouselType } from 'embla-carousel-react'

type EmblaApi = UseEmblaCarouselType[1]

export function useReinitOnSlideChange(emblaApi: EmblaApi) {
  useEffect(() => {
    if (!emblaApi) return

    const container = emblaApi.containerNode()
    const target = container.querySelector('[data-slot]') ?? container

    const observer = new MutationObserver(() => {
      const index = emblaApi.selectedSnap()
      emblaApi.reInit()
      const total = emblaApi.snapList().length
      if (total > 0) emblaApi.goTo(Math.min(index, total - 1), true)
    })

    observer.observe(target, { childList: true })
    return () => observer.disconnect()
  }, [emblaApi])
}
