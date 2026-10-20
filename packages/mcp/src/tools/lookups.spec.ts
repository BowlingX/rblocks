import { LookupError, type LookupTransport } from '@rblocks/core/cms/lookups'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { searchLookup, searchLookupInput } from './lookups.js'

const signal = new AbortController().signal

const transport = vi.fn<LookupTransport>(async (request) =>
  request.op === 'resolve'
    ? {
        options: [{ value: 1, label: 'Rooms', selectable: false }],
        complete: false,
      }
    : {
        options: [
          {
            value: 'caldera',
            label: 'Caldera',
            image: 'data:image/png;base64,',
          },
          { value: 'blue', label: 'Blue' },
        ],
        complete: true,
      },
)

const input = searchLookupInput([
  {
    lookups: [
      { path: 'hotel', lookup: 'hotels', mode: 'search', multiple: false },
    ],
  },
  {
    lookups: [{ path: 'room', lookup: 'rooms', mode: 'tree', multiple: false }],
  },
  {},
])!

describe('searchLookup', () => {
  it('names every lookup the descriptors use, or none', () => {
    expect(input.safeParse({ lookup: 'rooms' }).success).toBe(true)
    expect(input.safeParse({ lookup: 'other' }).success).toBe(false)
    expect(
      input.safeParse({ lookup: 'hotels', query: 'x', values: [1] }).success,
    ).toBe(false)
    expect(searchLookupInput([{}])).toBeNull()
  })

  it('passes completeness through and leaves images out', async () => {
    expect(await searchLookup(transport, { lookup: 'rooms' }, signal)).toEqual({
      options: [
        { value: 'caldera', label: 'Caldera' },
        { value: 'blue', label: 'Blue' },
      ],
      complete: true,
    })
  })

  it('labels stored values and names the ones it does not know', async () => {
    expect(
      await searchLookup(
        transport,
        { lookup: 'rooms', values: [1, 99] },
        signal,
      ),
    ).toEqual({
      options: [{ value: 1, label: 'Rooms', selectable: false }],
      complete: false,
      missing: [99],
    })
  })

  it('refuses values the lookup contract rejects as a tool error', async () => {
    const { error } = z.array(z.number()).safeParse(['x'])
    const refusing = vi.fn<LookupTransport>(async () => {
      throw new LookupError(z.prettifyError(error!), 400, { cause: error })
    })
    await expect(
      searchLookup(refusing, { lookup: 'rooms', values: ['x'] }, signal),
    ).rejects.toThrow(
      'Lookup "rooms" refused `values`:\n  "values.0": Invalid input: expected number, received string',
    )
  })
})
