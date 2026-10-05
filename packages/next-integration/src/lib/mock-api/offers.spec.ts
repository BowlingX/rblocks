import { describe, expect, it } from 'vitest'

import { quoteOffers } from './offers'

describe('quoteOffers', () => {
  it('quotes the cheapest hotel for the season and room, after the discount', async () => {
    const [allFive, unknown] = await quoteOffers([
      {
        hotels: ['caldera', 'riviera'],
        season: 'shoulder',
        room: 11,
        perks: ['dining.breakfast', 'gone'],
        discount: 20,
      },
      { hotels: ['gone'], season: 'gone', room: 0, perks: [], discount: 0 },
    ])
    expect(allFive).toEqual({
      from: 143,
      currency: 'EUR',
      perks: ['Breakfast'],
    })
    expect(unknown?.from).toBeNull()
  })

  it('applies season and room multipliers', async () => {
    const [quote] = await quoteOffers([
      { hotels: ['blue'], season: 'high', room: 22, perks: [], discount: 0 },
    ])
    expect(quote?.from).toBe(Math.round(360 * 1.3 * 1.8))
  })
})
