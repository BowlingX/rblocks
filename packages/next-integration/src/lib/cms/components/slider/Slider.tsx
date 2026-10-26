'use client'

import { useImperativeHandle, useMemo } from 'react'

import { cx } from 'cva'
import autoplayPlugin from 'embla-carousel-autoplay'
import fadePlugin from 'embla-carousel-fade'
import useEmblaCarousel from 'embla-carousel-react'

import type { SliderProps } from '@/lib/cms/schemas/slider.schema'

import { clampInterval } from '@/lib/cms/schemas/slider-interval'

import styles from './slider.module.css'
import { SliderControls } from './SliderControls'
import { useSlotSlider } from './use-slot-slider'

export function Slider({
  slots,
  autoplay,
  interval: storedInterval,
  editorApiRef,
}: SliderProps) {
  const interval = clampInterval(storedInterval)
  const plugins = useMemo(
    () => [fadePlugin(), autoplayPlugin({ delay: interval * 1000 })],
    [interval],
  )
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, draggable: false, slides: '[data-hero-slide]' },
    plugins,
  )
  const { count, selected } = useSlotSlider(emblaApi, slots, 'slides', {
    autoplay,
  })
  useImperativeHandle(
    editorApiRef,
    () => ({
      nextSlide: () => emblaApi?.goToNext(),
      previousSlide: () => emblaApi?.goToPrev(),
    }),
    [emblaApi],
  )

  return (
    <section
      className={cx(
        'relative h-[clamp(560px,84vh,860px)] overflow-hidden',
        styles['section'],
      )}
    >
      <div ref={emblaRef} className="h-full overflow-hidden">
        <div className="flex h-full [&_[data-hero-slide]]:min-w-0 [&_[data-hero-slide]]:shrink-0 [&_[data-hero-slide]]:grow-0 [&_[data-hero-slide]]:basis-full">
          {slots.slides}
        </div>
      </div>
      <SliderControls
        emblaApi={emblaApi}
        selected={selected}
        count={count}
        autoplay={autoplay}
        interval={interval}
      />
    </section>
  )
}
