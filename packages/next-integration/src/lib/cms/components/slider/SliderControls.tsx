'use client'

import {
  type CSSProperties,
  type MouseEvent,
  useCallback,
  useMemo,
} from 'react'

import type { UseEmblaCarouselType } from 'embla-carousel-react'

import { SliderDot } from './SliderDot'
import { SliderNav } from './SliderNav'

type EmblaApi = UseEmblaCarouselType[1]

interface SliderControlsProps {
  emblaApi: EmblaApi
  selected: number
  count: number
  autoplay: boolean
  interval: number
}

export function SliderControls({
  emblaApi,
  selected,
  count,
  autoplay,
  interval,
}: SliderControlsProps) {
  const resetTimer = useCallback(() => {
    emblaApi?.plugins().autoplay?.reset()
  }, [emblaApi])
  const scrollPrev = useCallback(() => {
    emblaApi?.goToPrev()
    resetTimer()
  }, [emblaApi, resetTimer])
  const scrollNext = useCallback(() => {
    emblaApi?.goToNext()
    resetTimer()
  }, [emblaApi, resetTimer])
  const handleDot = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      emblaApi?.goTo(Number(event.currentTarget.dataset['index']))
      resetTimer()
    },
    [emblaApi, resetTimer],
  )
  const fillStyle = useMemo(
    () => ({ '--dash-dur': `${interval}s` }) as CSSProperties,
    [interval],
  )

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20">
      <div className="mx-auto flex max-w-7xl items-end justify-between px-8 pb-8">
        <div className="pointer-events-auto flex items-center gap-2.5">
          {Array.from({ length: count }, (_, i) => (
            <SliderDot
              key={i}
              index={i}
              active={i === selected}
              autoplay={autoplay}
              fillStyle={fillStyle}
              onClick={handleDot}
            />
          ))}
        </div>
        <SliderNav
          selected={selected}
          count={count}
          onPrev={scrollPrev}
          onNext={scrollNext}
        />
      </div>
    </div>
  )
}
