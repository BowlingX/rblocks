import Link from 'next/link'

import type { OfferCardProps } from '@/lib/cms/schemas/offer-card.schema'

import { hrefOf } from '@/lib/cms/routing'

import { OfferCardMedia } from './OfferCardMedia'
import { OfferPrice } from './OfferPrice'

export function OfferCard({
  image,
  badge,
  scope,
  title,
  meta,
  priceLabel,
  offer,
  priceUnit,
  ctaLabel,
  link,
}: OfferCardProps) {
  return (
    <Link
      href={hrefOf(link)}
      className="block border border-navy/12 bg-white text-navy transition-[translate,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-card"
    >
      <OfferCardMedia image={image} badge={badge} />
      <div className="p-[26px] pb-7">
        <div className="text-[11px] font-semibold tracking-[0.2em] text-gold">
          {scope}
        </div>
        <div className="mt-2.5 mb-2">{title}</div>
        {meta}
        {offer.data?.perks.length ? (
          <p className="mt-3 text-xs font-semibold tracking-[0.08em] text-gold">
            {offer.data.perks.join(' · ')}
          </p>
        ) : null}
        <div className="mt-[22px] flex items-baseline justify-between gap-3 border-t border-navy/10 pt-[18px]">
          <div className="flex items-baseline gap-[7px]">
            <span className="text-xs font-medium text-slate-muted">
              {priceLabel}
            </span>
            <span className="font-display text-[28px] leading-none text-navy">
              <OfferPrice offer={offer} />
            </span>
            <span className="text-xs font-medium text-slate-muted">
              {priceUnit}
            </span>
          </div>
          <span className="text-xs font-bold tracking-[0.14em] text-gold uppercase">
            {ctaLabel}
          </span>
        </div>
      </div>
    </Link>
  )
}
