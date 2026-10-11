import type { OfferCardProps } from '@/lib/cms/schemas/offer-card.schema'

import { AssetImage } from '../AssetImage'

interface OfferCardMediaProps {
  image: OfferCardProps['image']
  badge: string
}

export function OfferCardMedia({ image, badge }: OfferCardMediaProps) {
  const delivery = image?.data

  return (
    <div className="relative h-[230px] overflow-hidden bg-linear-160 from-navy-light to-navy-deep">
      {delivery ? (
        <AssetImage
          fill
          delivery={delivery}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
        />
      ) : null}
      {badge ? (
        <span className="absolute top-4 left-4 bg-gold px-3 py-[9px] text-[11px] leading-none font-bold tracking-[0.16em] text-navy-deep">
          {badge}
        </span>
      ) : null}
    </div>
  )
}
