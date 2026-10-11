import type { OfferCardProps } from '@/lib/cms/schemas/offer-card.schema'

const euros = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

export function OfferPrice({ offer }: { offer: OfferCardProps['offer'] }) {
  if (offer.status === 'loading') {
    return (
      <span className="inline-block h-7 w-20 animate-pulse bg-navy/10 align-middle" />
    )
  }
  const from = offer.data?.from
  return <>{from == null ? '—' : euros.format(from)}</>
}
