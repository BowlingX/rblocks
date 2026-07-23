import { useEffect, useState } from 'react'

import type { SlotsRecord } from '@rblocks/core/schema'
import type { UseEmblaCarouselType } from 'embla-carousel-react'

import { useSlotChildCount } from '@rblocks/core/cms'

import { useReinitOnSlideChange } from './use-reinit-on-slide-change'

type EmblaApi = UseEmblaCarouselType[1]

export interface SlotSliderOptions {
  autoplay?: boolean
}

/**
 * Wires an embla carousel to a slide slot: exposes the slot child count
 * (correct in SSR, live in the editor) and the selected snap, re-initializes
 * embla when the slot DOM changes (including reorders), and starts or stops
 * the autoplay plugin.
 */
export function useSlotSlider<T extends SlotsRecord>(
  emblaApi: EmblaApi,
  slots: T | null | undefined,
  name: keyof T & string,
  { autoplay = false }: SlotSliderOptions = {},
) {
  const count = useSlotChildCount(slots, name)
  const [selected, setSelected] = useState(0)

  useReinitOnSlideChange(emblaApi)

  useEffect(() => {
    if (!emblaApi) return

    const onSelect = () => setSelected(emblaApi.selectedSnap())
    const onReinit = () => {
      setSelected(emblaApi.selectedSnap())
      const autoplayPlugin = emblaApi.plugins().autoplay
      if (autoplay) autoplayPlugin?.play()
      else autoplayPlugin?.stop()
    }

    onReinit()
    emblaApi.on('select', onSelect).on('reinit', onReinit)
    return () => {
      emblaApi.off('select', onSelect).off('reinit', onReinit)
    }
  }, [emblaApi, autoplay])

  return { count, selected }
}
