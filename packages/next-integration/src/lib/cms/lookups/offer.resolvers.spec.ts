import { describe, expect, it } from 'vitest'

import {
  hotelsResolver,
  perksResolver,
  roomsResolver,
  seasonsResolver,
} from './offer.resolvers'

const signal = new AbortController().signal
const context = { signal, limit: 20 }

describe('offer lookups', () => {
  it('searches and labels hotels with a description and thumbnail', async () => {
    const [found] = await hotelsResolver.search('mykonos', context)
    expect(found).toMatchObject({
      value: 'blue',
      label: 'Adonis Blue',
      description: 'Psarou, Mykonos · 40 rooms',
      image: expect.stringMatching(/^data:image\/svg\+xml,/u),
    })
    const labelled = await hotelsResolver.resolve(['palazzo'], { signal })
    expect(labelled.map((option) => option.label)).toEqual(['Adonis Palazzo'])
  })

  it('lists every season', async () => {
    const all = await seasonsResolver.search('', context)
    expect(all.map((option) => option.value)).toEqual([
      'low',
      'shoulder',
      'high',
      'peak',
    ])
  })

  it('lists room categories and perks as trees with unpickable groups', async () => {
    const roomOptions = await roomsResolver.search('', context)
    expect(roomOptions.slice(0, 2)).toEqual([
      { value: 1, label: 'Rooms', selectable: false },
      { value: 11, label: 'Deluxe sea view', selectable: true, parent: 1 },
    ])
    const spa = await perksResolver.search('spa', context)
    expect(spa.map((option) => option.value)).toEqual([
      'wellness',
      'wellness.spa',
    ])
  })
})
