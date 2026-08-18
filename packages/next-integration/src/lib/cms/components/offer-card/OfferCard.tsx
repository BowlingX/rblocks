import Link from 'next/link'

import { hrefOf } from '@/lib/cms/routing'

import type { OfferCardProps } from '../../schemas/offer-card.schema'

import { OfferCardMedia } from './OfferCardMedia'

export function OfferCard({
  image,
  badge,
  scope,
  title,
  meta,
  priceLabel,
  price,
  priceUnit,
  ctaLabel,
  link,
}: OfferCardProps) {
  return (
    <Link
      href={hrefOf(link)}
      className="block border border-navy/12 bg-white text-navy transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_22px_44px_-18px_rgba(8,32,58,0.3)]"
    >
      <OfferCardMedia image={image} badge={badge} />
      <div className="p-[26px] pb-7">
        <div className="text-[11px] font-semibold tracking-[0.2em] text-gold">
          {scope}
        </div>
        <div className="mt-2.5 mb-2">{title}</div>
        {meta}
        <div className="mt-[22px] flex items-baseline justify-between gap-3 border-t border-navy/10 pt-[18px]">
          <div className="flex items-baseline gap-[7px]">
            <span className="text-xs font-medium text-slate-muted">
              {priceLabel}
            </span>
            <span className="font-display text-[28px] leading-none text-navy">
              {price}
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
