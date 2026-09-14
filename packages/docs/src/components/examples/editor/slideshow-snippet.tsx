'use client'

import { useCallback, useEffect, useImperativeHandle, useState } from 'react'

import {
  defineComponent,
  editorApi,
  field,
  type PropsOf,
} from '@rblocks/core/schema'
import { ChevronLeft, ChevronRight } from 'lucide-react'

type SlideshowEditorApi = {
  nextSlide(): void
  previousSlide(): void
}

const slideshowSchema = defineComponent({
  type: 'slideshow',
  displayLabel: 'Slideshow',
  defaultValues: () => ({ autoplay: true, interval: 4 }),
  props: field.object({
    autoplay: field.boolean({ label: 'Autoplay' }),
    interval: field.number({ label: 'Interval (seconds)' }).min(1).max(10),
  }),
  editor: {
    api: editorApi<SlideshowEditorApi>(),
    overrideProps: { autoplay: false },
    actions: [
      {
        id: 'previous-slide',
        label: 'Previous slide',
        icon: <ChevronLeft />,
        run: ({ api }) => api.previousSlide(),
      },
      {
        id: 'next-slide',
        label: 'Next slide',
        icon: <ChevronRight />,
        run: ({ api }) => api.nextSlide(),
      },
    ],
  },
})

export type SlideshowProps = PropsOf<typeof slideshowSchema>

const SLIDES = [
  { title: 'Aurora', gradient: 'from-violet-500 to-sky-400' },
  { title: 'Dune', gradient: 'from-amber-400 to-rose-500' },
  { title: 'Reef', gradient: 'from-emerald-400 to-cyan-500' },
]

function Slideshow({ autoplay, interval, editorApiRef }: SlideshowProps) {
  const [index, setIndex] = useState(0)

  const nextSlide = useCallback(
    () => setIndex((i) => (i + 1) % SLIDES.length),
    [],
  )
  const previousSlide = useCallback(
    () => setIndex((i) => (i + SLIDES.length - 1) % SLIDES.length),
    [],
  )

  useImperativeHandle(editorApiRef, () => ({ nextSlide, previousSlide }), [
    nextSlide,
    previousSlide,
  ])

  useEffect(() => {
    if (!autoplay) return
    const timer = setInterval(nextSlide, interval * 1000)
    return () => clearInterval(timer)
  }, [autoplay, interval, nextSlide])

  return (
    <section className="bg-white p-10 dark:bg-zinc-950">
      <div className="relative mx-auto h-56 max-w-xl overflow-hidden rounded-xl">
        {SLIDES.map((slide, i) => (
          <div
            key={slide.title}
            className={`absolute inset-0 flex items-center justify-center bg-linear-to-br ${slide.gradient} transition-opacity duration-500 ${
              i === index ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="text-2xl font-semibold text-white drop-shadow">
              {slide.title}
            </span>
          </div>
        ))}
        <span className="absolute top-3 right-3 rounded-full bg-black/40 px-3 py-1 text-xs font-medium text-white">
          {autoplay ? 'Autoplaying' : 'Autoplay paused'}
        </span>
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
          {SLIDES.map((slide, i) => (
            <span
              key={slide.title}
              className={`size-1.5 rounded-full ${
                i === index ? 'bg-white' : 'bg-white/40'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export const slideshowRegistry = {
  slideshow: { schema: slideshowSchema, component: Slideshow },
}
