import { LookupError, type LookupTransport } from '@rblocks/core/cms/lookups'
import { describe, expect, it, vi } from 'vitest'

import { resolveLookup, searchLookup } from './lookups.js'

function transport(): ReturnType<typeof vi.fn<LookupTransport>> {
  return vi.fn<LookupTransport>(() =>
    Promise.resolve({
      options: [{ value: 'h1', label: 'Hotel', description: undefined }],
      complete: true,
    }),
  )
}

describe('lookups', () => {
  it('searches with at most as many options as a lookup answers', async () => {
    const lookup = transport()
    expect(
      await searchLookup(lookup, { lookup: 'hotels', query: 'ho', limit: 500 }),
    ).toEqual({ options: [{ value: 'h1', label: 'Hotel' }] })
    expect(lookup).toHaveBeenCalledWith(
      { op: 'search', lookup: 'hotels', query: 'ho', limit: 50 },
      expect.any(AbortSignal),
    )
  })

  it('resolves as many values as a lookup takes at once', async () => {
    const lookup = transport()
    const values = Array.from({ length: 120 }, (_, index) => index)
    await resolveLookup(lookup, { lookup: 'rooms', values })
    expect(lookup.mock.calls[0]?.[0]).toMatchObject({
      op: 'resolve',
      values: values.slice(0, 100),
    })
    expect(
      await resolveLookup(lookup, { lookup: 'rooms', values: [] }),
    ).toEqual({ options: [] })
    expect(lookup).toHaveBeenCalledTimes(1)
  })

  it('answers unsupported without lookups and rejected for a failed lookup', async () => {
    const request = { lookup: 'hotels', query: '', limit: 5 }
    await expect(searchLookup(undefined, request)).rejects.toMatchObject({
      code: 'unsupported',
    })
    const refused = vi.fn<LookupTransport>(() =>
      Promise.reject(new LookupError('Unknown lookup', 404)),
    )
    await expect(searchLookup(refused, request)).rejects.toMatchObject({
      code: 'rejected',
      message: 'Unknown lookup',
    })
    const broken = vi.fn<LookupTransport>(() =>
      Promise.reject(new Error('offline')),
    )
    await expect(searchLookup(broken, request)).rejects.toThrow('offline')
  })
})
