import { useMemo } from 'react'

import type { TestimonialsProps } from '../../schemas/testimonials.schema'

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

export function Testimonials({
  eyebrow,
  title,
  rating,
  testimonials,
  paddingTop,
  paddingBottom,
}: TestimonialsProps) {
  const paddingStyle = useMemo(
    () => ({ paddingTop, paddingBottom }),
    [paddingTop, paddingBottom],
  )
  const items = testimonials.data ?? []
  const placeholderCount =
    testimonials.status === 'loading'
      ? Math.max(0, testimonials.input.count - items.length)
      : 0

  return (
    <section className="bg-navy" style={paddingStyle}>
      <div className="mx-auto max-w-7xl px-8">
        <div className="mx-auto max-w-[680px] text-center">
          <div className="flex items-center justify-center gap-3.5">
            <span className="h-px w-9 bg-gold" />
            <span className="text-xs font-semibold tracking-[0.26em] text-gold">
              {eyebrow}
            </span>
            <span className="h-px w-9 bg-gold" />
          </div>
          <div className="mt-3.5">{title}</div>
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-3">
            <span className="text-[15px] tracking-[4px] text-gold">
              {STARS}
            </span>
            <span className="text-[13.5px] font-medium text-sand/70">
              {rating}
            </span>
          </div>
        </div>
        <div className="mt-14 grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-6">
          {items.map((t) => (
            <figure key={t.id} className={cardClassName}>
              <span className="text-[13px] tracking-[4px] text-gold">
                {STARS}
              </span>
              <blockquote className="font-display text-xl leading-[1.55] text-pretty text-sand">
                “{t.quote}”
              </blockquote>
              <figcaption className="mt-auto">
                <div className="text-[13px] font-bold tracking-[0.14em] text-gold uppercase">
                  {t.who}
                </div>
                <div className="mt-[7px] text-[12.5px] leading-normal font-medium text-sand/60">
                  {t.stay}
                </div>
              </figcaption>
            </figure>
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
