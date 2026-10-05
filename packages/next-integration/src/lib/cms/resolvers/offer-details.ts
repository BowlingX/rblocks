import { defineResolver } from '@rblocks/core/schema'

import { quoteOffers } from '@/lib/mock-api/offers'

import { offerInput } from '../schemas/offer-card.schema'

export const offerDetailsResolver = defineResolver(offerInput, {
  load: (inputs) => quoteOffers(inputs),
})
