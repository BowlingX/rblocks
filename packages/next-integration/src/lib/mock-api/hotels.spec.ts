import { describe, expect, it } from 'vitest'

import { getHotels, hotelById, hotelThumbnail, searchHotels } from './hotels'

describe('hotels', () => {
  it('searches names and locations, up to the limit', async () => {
    const crete = await searchHotels(' CRETE ', { limit: 5 })
    expect(crete.map((hotel) => hotel.id)).toEqual(['elounda', 'chania'])
    expect(await searchHotels('', { limit: 3 })).toHaveLength(3)
  })

  it('gets hotels in the requested order and drops unknown ids', async () => {
    const found = await getHotels(['blue', 'gone', 'caldera'])
    expect(found.map((hotel) => hotel.id)).toEqual(['blue', 'caldera'])
  })

  it('stops when the request is aborted', async () => {
    await expect(
      searchHotels('x', { limit: 5, signal: AbortSignal.abort() }),
    ).rejects.toThrow('aborted')
  })

  it('draws an inline thumbnail', () => {
    expect(hotelThumbnail(hotelById('caldera')!)).toMatch(
      /^data:image\/svg\+xml,/u,
    )
  })
})
