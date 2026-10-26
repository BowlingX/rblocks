import {
  defineComponent,
  editorApi,
  field,
  type PropsOf,
} from '@rblocks/core/schema'
import { ChevronLeft, ChevronRight, GalleryHorizontal } from 'lucide-react'

import { heroDefaults, heroSchema } from './hero.schema'
import { heading, inline, paragraph } from './richtext-defaults'

const base = heroDefaults()

const INTERVAL_SECONDS = { min: 1, max: 60 }

/** Keeps a stored autoplay interval within the field's bounds, even when it was written past their validation. */
export function clampInterval(seconds: number) {
  return Math.min(Math.max(seconds, INTERVAL_SECONDS.min), INTERVAL_SECONDS.max)
}

type SliderEditorApi = {
  nextSlide(): void
  previousSlide(): void
}

function heroSlide(overrides: Partial<ReturnType<typeof heroDefaults>>) {
  return { type: 'hero' as const, props: { ...base, ...overrides } }
}

export const sliderSchema = defineComponent({
  type: 'slider',
  displayLabel: 'Slider',
  category: 'Sections',
  treeIcon: <GalleryHorizontal />,
  slots: {
    slides: { label: 'Slides', allowedTypes: [heroSchema] },
  },
  defaultSlots: {
    slides: [
      heroSlide({}),
      heroSlide({
        eyebrow: inline('ADULTS ONLY · OIA, SANTORINI'),
        title: heading('Adonis Caldera Suites'),
        subtitle: paragraph(
          'Sixty suites carved into the caldera cliff, each with a private plunge pool above the Aegean.',
        ),
        price: inline('€289'),
      }),
      heroSlide({
        eyebrow: inline('CITY & SEA · VOULIAGMENI, ATHENS'),
        title: heading('Adonis Riviera'),
        subtitle: paragraph(
          "The capital's seaside address — marble, bougainvillea and the Acropolis twenty minutes away.",
        ),
        price: inline('€189'),
      }),
    ],
  },
  defaultValues: () => ({
    autoplay: true,
    interval: 6,
  }),
  props: field.object({
    autoplay: field.boolean({ label: 'Autoplay' }),
    interval: field
      .number({ label: 'Interval (seconds)' })
      .min(INTERVAL_SECONDS.min)
      .max(INTERVAL_SECONDS.max),
  }),
  editor: {
    api: editorApi<SliderEditorApi>(),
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

export type SliderProps = PropsOf<typeof sliderSchema>
