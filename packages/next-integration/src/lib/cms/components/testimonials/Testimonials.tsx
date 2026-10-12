import type {
  Testimonial,
  TestimonialsProps,
} from '@/lib/cms/schemas/testimonials.schema'

import { Eyebrow } from '../Eyebrow'
import { loadingPlaceholders } from '../loading-placeholders'
import { usePaddingStyle } from '../use-padding-style'

const STARS = '★★★★★'

const cardClassName =
  'flex flex-col gap-6 border border-sand/15 bg-sand/5 px-[34px] py-9'

function SkeletonCard() {
  return (
    <figure aria-hidden className={`${cardClassName} animate-pulse`}>
      <div className="h-3 w-20 bg-sand/20" />
      <div className="h-24 bg-sand/10" />
      <div className="mt-auto h-3 w-32 bg-sand/20" />
    </figure>
  )
}

function TestimonialsHeader({
  eyebrow,
  title,
  rating,
}: Pick<TestimonialsProps, 'eyebrow' | 'title' | 'rating'>) {
  return (
    <div className="mx-auto max-w-[680px] text-center">
      <Eyebrow centered>{eyebrow}</Eyebrow>
      <div className="mt-3.5">{title}</div>
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-3">
        <span className="text-[15px] tracking-[4px] text-gold">{STARS}</span>
        <span className="text-[13.5px] font-medium text-sand/70">{rating}</span>
      </div>
    </div>
  )
}

function TestimonialCard({ quote, who, stay }: Testimonial) {
  return (
    <figure className={cardClassName}>
      <span className="text-[13px] tracking-[4px] text-gold">{STARS}</span>
      <blockquote className="font-display text-xl leading-[1.55] text-pretty text-sand">
        “{quote}”
      </blockquote>
      <figcaption className="mt-auto">
        <div className="text-[13px] font-bold tracking-[0.14em] text-gold uppercase">
          {who}
        </div>
        <div className="mt-[7px] text-[12.5px] leading-normal font-medium text-sand/60">
          {stay}
        </div>
      </figcaption>
    </figure>
  )
}

export function Testimonials({
  eyebrow,
  title,
  rating,
  testimonials,
  paddingTop,
  paddingBottom,
}: TestimonialsProps) {
  const paddingStyle = usePaddingStyle(paddingTop, paddingBottom)
  const items = testimonials.data ?? []
  const placeholderCount = loadingPlaceholders(
    testimonials.status,
    items.length,
    testimonials.input.count,
  )

  return (
    <section className="bg-navy" style={paddingStyle}>
      <div className="mx-auto max-w-7xl px-8">
        <TestimonialsHeader eyebrow={eyebrow} title={title} rating={rating} />
        <div className="mt-14 grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-6">
          {items.map((t) => (
            <TestimonialCard key={t.id} {...t} />
          ))}
          {Array.from({ length: placeholderCount }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
          {testimonials.status === 'error' && (
            <p className="text-[13.5px] text-sand/50">
              Guest voices are unavailable right now.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
