import { useMemo } from 'react'

import Link from 'next/link'

import { hrefOf } from '@/lib/cms/routing'

import type { OffersStripProps } from '../../schemas/offers-strip.schema'

export function OffersStrip({
  slots,
  eyebrow,
  title,
  ctaLabel,
  ctaLink,
  paddingTop,
  paddingBottom,
}: OffersStripProps) {
  const paddingStyle = useMemo(
    () => ({ paddingTop, paddingBottom }),
    [paddingTop, paddingBottom],
  )
  return (
    <section className="bg-sand" style={paddingStyle}>
      <div className="mx-auto max-w-7xl px-8">
        <div className="mb-11 flex flex-wrap items-end justify-between gap-[18px]">
          <div>
            <div className="flex items-center gap-3.5">
              <span className="h-px w-9 bg-gold" />
              <span className="text-xs font-semibold tracking-[0.26em] text-gold">
                {eyebrow}
              </span>
            </div>
            <div className="mt-3.5">{title}</div>
          </div>
          <Link
            href={hrefOf(ctaLink)}
            className="border-b border-gold px-0.5 py-2.5 text-[13px] font-semibold tracking-[0.12em] text-navy uppercase transition-colors hover:text-gold"
          >
            {ctaLabel}
          </Link>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(290px,1fr))] gap-7">
          {slots.offers}
        </div>
      </div>
    </section>
  )
}
