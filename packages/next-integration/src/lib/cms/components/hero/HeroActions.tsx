import type { ReactNode } from 'react'

import Link from 'next/link'

interface HeroActionsProps {
  priceLabel: string
  price: ReactNode
  priceUnit: string
  primaryLabel: ReactNode
  primaryHref: string
  secondaryLabel: ReactNode
  secondaryHref: string
}

export function HeroActions({
  priceLabel,
  price,
  priceUnit,
  primaryLabel,
  primaryHref,
  secondaryLabel,
  secondaryHref,
}: HeroActionsProps) {
  return (
    <div className="mt-8 flex flex-wrap items-end gap-4 gap-x-10">
      <div>
        <div className="text-[11px] font-semibold tracking-[0.22em] text-sand/65 uppercase">
          {priceLabel}
        </div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-display text-[42px] leading-none text-gold">
            {price}
          </span>
          <span className="text-sm text-sand/75">{priceUnit}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-3.5">
        <Link
          href={primaryHref}
          className="bg-gold px-7 py-4 text-[13px] font-bold tracking-[0.14em] text-navy-deep uppercase transition-colors hover:bg-sand"
        >
          {primaryLabel}
        </Link>
        <Link
          href={secondaryHref}
          className="border border-sand/45 px-7 py-4 text-[13px] font-semibold tracking-[0.14em] text-sand uppercase transition-colors hover:border-gold hover:text-gold"
        >
          {secondaryLabel}
        </Link>
      </div>
    </div>
  )
}
