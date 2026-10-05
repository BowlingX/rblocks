import { afterEach, describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { defineLookup, defineLookupResolver } from '#schema'

import { createLookupHandler } from './handler.js'
import { createLookupRegistry } from './registry.js'

const ORIGIN = 'https://site.example'
const SAME_ORIGIN = { 'sec-fetch-site': 'same-origin' }

const rooms = defineLookup({ name: 'rooms', value: z.number().int() })
const seasons = defineLookup({
  name: 'seasons',
  value: z.string(),
  mode: 'list',
})

const resolve = vi.fn(async (ids: number[]) =>
  ids
    .filter((id) => id < 100)
    .map((id) => ({ value: id, label: `Room ${id}` })),
)

const handler = createLookupHandler(
  createLookupRegistry([
    defineLookupResolver(rooms, {
      search: async (query, { signal }) => {
        if (query === 'boom') throw new Error('upstream down')
        if (query === 'bad') return JSON.parse('[{"value":"x","label":"x"}]')
        if (query === 'slow') {
          await new Promise((_, reject) => {
            signal.throwIfAborted()
            signal.addEventListener('abort', () => reject(signal.reason))
          })
        }
        return [{ value: 1, label: `Match ${query}` }]
      },
      resolve,
    }),
    defineLookupResolver(seasons, {
      list: async () => [
        { value: 'low', label: 'Low' },
        { value: 'high', label: 'High' },
      ],
    }),
  ]),
  { origin: ORIGIN },
)

function post(
  body: unknown,
  headers: Record<string, string> = SAME_ORIGIN,
  signal?: AbortSignal,
) {
  const request = new Request(`${ORIGIN}/api/rblocks/lookup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
  if (signal) Object.defineProperty(request, 'signal', { value: signal })
  return handler(request)
}

afterEach(() => {
  resolve.mockClear()
})

describe('createLookupHandler', () => {
  it('searches and resolves typed values', async () => {
    const searched = await post({ op: 'search', lookup: 'rooms', query: 'sea' })
    expect(searched.status).toBe(200)
    expect(searched.headers.get('cache-control')).toBe('no-store')
    await expect(searched.json()).resolves.toEqual({
      options: [{ value: 1, label: 'Match sea' }],
      complete: false,
    })

    const resolved = await post({
      op: 'resolve',
      lookup: 'rooms',
      values: [7, 700],
    })
    await expect(resolved.json()).resolves.toEqual({
      options: [{ value: 7, label: 'Room 7' }],
      complete: false,
    })
  })

  it('marks an unfiltered list as complete', async () => {
    const all = await post({ op: 'search', lookup: 'seasons', query: ' ' })
    await expect(all.json()).resolves.toMatchObject({ complete: true })
    const some = await post({ op: 'search', lookup: 'seasons', query: 'hi' })
    await expect(some.json()).resolves.toEqual({
      options: [{ value: 'high', label: 'High' }],
      complete: false,
    })
  })

  it('refuses cross-site requests', async () => {
    const request = { op: 'search', lookup: 'rooms', query: 'x' }
    expect(
      (await post(request, { 'sec-fetch-site': 'cross-site' })).status,
    ).toBe(403)
    expect(
      (await post(request, { origin: 'https://evil.example' })).status,
    ).toBe(403)
    expect((await post(request, { origin: ORIGIN })).status).toBe(200)
    expect((await post(request, {})).status).toBe(200)
  })

  it('answers 400 for invalid requests and values, 404 for unknown lookups', async () => {
    expect((await post({ op: 'search', lookup: 'rooms' })).status).toBe(400)
    expect(
      (await post({ op: 'resolve', lookup: 'rooms', values: ['7'] })).status,
    ).toBe(400)
    expect(resolve).not.toHaveBeenCalled()
    expect(
      (await post({ op: 'search', lookup: 'nope', query: '' })).status,
    ).toBe(404)
  })

  it('answers 502 without upstream details when the resolver fails or breaks its contract', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const failed = await post({ op: 'search', lookup: 'rooms', query: 'boom' })
    expect(failed.status).toBe(502)
    await expect(failed.json()).resolves.toEqual({
      error: 'Lookup "rooms" failed.',
    })
    expect(
      (await post({ op: 'search', lookup: 'rooms', query: 'bad' })).status,
    ).toBe(502)
    expect(error).toHaveBeenCalledTimes(2)
    error.mockRestore()
  })

  it('passes the request signal to the resolver', async () => {
    const controller = new AbortController()
    const pending = post(
      { op: 'search', lookup: 'rooms', query: 'slow' },
      undefined,
      controller.signal,
    )
    controller.abort()
    expect((await pending).status).toBe(499)
  })
})
