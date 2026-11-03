import type { SchemaRegistry } from '@rblocks/core/cms'

import { LookupError, type LookupTransport } from '@rblocks/core/cms/lookups'
import { defineComponent, defineLookup, field } from '@rblocks/core/schema'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { createLookups } from './lookups.js'

const hotels = defineLookup({ name: 'hotels', value: z.string() })

const seasons = defineLookup({
  name: 'seasons',
  value: z.string(),
  mode: 'list',
})

const registry: SchemaRegistry = {
  stay: defineComponent({
    type: 'stay',
    props: field.object({
      hotel: field.lookup(hotels),
      season: field.lookup(seasons),
    }),
  }),
}

const SEASONS = [
  { value: 'summer', label: 'Summer' },
  { value: 'winter', label: 'Winter' },
]

function transport() {
  return vi.fn<LookupTransport>((request) =>
    Promise.resolve({
      options:
        request.op === 'resolve'
          ? request.values.map((value) => ({
              value,
              label: `Hotel ${String(value)}`,
            }))
          : request.lookup === 'seasons'
            ? SEASONS
            : [{ value: 'h1', label: 'Hotel', description: undefined }],
      complete: true,
    }),
  )
}

function waitingForAbort(): LookupTransport {
  return (request, signal) =>
    new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')))
      if (request.op === 'search' && request.query === 'newer') {
        resolve({ options: [], complete: true })
      }
    })
}

describe('createLookups', () => {
  it("searches a search lookup with native's limit", async () => {
    const lookup = transport()
    expect(
      await createLookups(lookup, registry).search({
        lookup: 'hotels',
        query: 'ho',
        limit: 10,
      }),
    ).toEqual({ options: [{ value: 'h1', label: 'Hotel' }] })
    expect(lookup).toHaveBeenCalledWith(
      { op: 'search', lookup: 'hotels', query: 'ho', limit: 10 },
      expect.any(AbortSignal),
    )
  })

  it('loads a list lookup once and filters it locally', async () => {
    const lookup = transport()
    const lookups = createLookups(lookup, registry)
    const request = { lookup: 'seasons', query: 'sum', limit: 10 }
    expect(await lookups.search(request)).toEqual({
      options: [SEASONS[0]],
    })
    expect(
      await lookups.resolve({ lookup: 'seasons', values: ['winter'] }),
    ).toEqual({ options: [SEASONS[1]] })
    expect(lookup).toHaveBeenCalledOnce()
  })

  it('labels values from searches and resolves the rest in chunks', async () => {
    const lookup = transport()
    const lookups = createLookups(lookup, registry)
    await lookups.search({ lookup: 'hotels', query: '', limit: 10 })
    expect(await lookups.resolve({ lookup: 'hotels', values: ['h1'] })).toEqual(
      { options: [{ value: 'h1', label: 'Hotel' }] },
    )
    expect(await lookups.resolve({ lookup: 'hotels', values: [] })).toEqual({
      options: [],
    })
    expect(lookup).toHaveBeenCalledOnce()
    const values = Array.from({ length: 120 }, (_, index) => `r${index}`)
    const { options } = await lookups.resolve({ lookup: 'hotels', values })
    expect(options).toHaveLength(120)
    expect(lookup).toHaveBeenCalledTimes(3)
  })

  it('aborts a search a newer one of the same lookup replaced', async () => {
    const lookups = createLookups(waitingForAbort(), registry)
    const older = lookups.search({ lookup: 'hotels', query: 'old', limit: 5 })
    const newer = lookups.search({ lookup: 'hotels', query: 'newer', limit: 5 })
    await expect(older).rejects.toMatchObject({ code: 'rejected' })
    await expect(newer).resolves.toEqual({ options: [] })
  })

  it('answers unsupported without lookups and rejected for a failed lookup', async () => {
    const request = { lookup: 'hotels', query: '', limit: 5 }
    await expect(
      createLookups(undefined, registry).search(request),
    ).rejects.toMatchObject({ code: 'unsupported' })
    const refused = vi.fn<LookupTransport>(() =>
      Promise.reject(new LookupError('Unknown lookup', 404)),
    )
    await expect(
      createLookups(refused, registry).search(request),
    ).rejects.toMatchObject({ code: 'rejected', message: 'Unknown lookup' })
    const broken = vi.fn<LookupTransport>(() =>
      Promise.reject(new Error('offline')),
    )
    await expect(
      createLookups(broken, registry).search(request),
    ).rejects.toThrow('offline')
  })
})
