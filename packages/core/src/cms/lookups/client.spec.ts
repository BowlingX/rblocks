import { describe, expect, it, vi } from 'vitest'

import type { LookupTransport } from './types.js'

import { createLookupClient } from './client.js'

const signal = new AbortController().signal

const options = [
  { value: 1, label: 'Rooms', selectable: false },
  { value: 11, label: 'Deluxe sea view', parent: 1 },
  { value: 2, label: 'Suites', selectable: false },
  { value: 21, label: 'Caldera suite', parent: 2 },
]

function fakeTransport() {
  return vi.fn<LookupTransport>(async (request) => ({
    options:
      request.op === 'search'
        ? options
        : options.filter((o) => request.values.includes(o.value)),
    complete: false,
  }))
}

describe('createLookupClient', () => {
  it('labels values from earlier results and fetches only the rest', async () => {
    const transport = fakeTransport()
    const handle = createLookupClient(transport).handle('rooms', 'search')

    await handle.search('', signal)
    await expect(handle.resolve([11, 21], signal)).resolves.toHaveLength(2)
    expect(transport).toHaveBeenCalledTimes(1)

    const fresh = createLookupClient(transport).handle('rooms', 'search')
    await fresh.resolve([11], signal)
    await fresh.resolve([11, 21], signal)
    expect(transport).toHaveBeenLastCalledWith(
      { op: 'resolve', lookup: 'rooms', values: [21] },
      expect.any(AbortSignal),
    )
  })

  it('searches with the limit given, the transport default without one', async () => {
    const transport = fakeTransport()
    const handle = createLookupClient(transport).handle('rooms', 'search')

    await handle.search('sea', signal, 5)
    expect(transport).toHaveBeenLastCalledWith(
      { op: 'search', lookup: 'rooms', query: 'sea', limit: 5 },
      signal,
    )
    await handle.search('sea', signal)
    expect(transport.mock.lastCall?.[0]).toMatchObject({ limit: undefined })
  })

  it('shares one request between concurrent resolves of the same values', async () => {
    const transport = fakeTransport()
    const handle = createLookupClient(transport).handle('rooms', 'search')

    const [first, second] = await Promise.all([
      handle.resolve([11], signal),
      handle.resolve([11], signal),
    ])
    expect(first).toEqual([options[1]])
    expect(second).toEqual([options[1]])
    expect(transport).toHaveBeenCalledTimes(1)
  })

  it('resolves each value once, in requests the handler accepts', async () => {
    const transport = fakeTransport()
    const handle = createLookupClient(transport).handle('rooms', 'search')
    const values = Array.from({ length: 150 }, (_, index) => index)

    await handle.resolve([...values, 11], signal)
    expect(
      transport.mock.calls.map(([request]) =>
        request.op === 'resolve' ? request.values.length : 0,
      ),
    ).toEqual([100, 50])
  })

  it('loads a tree once and filters it locally', async () => {
    const transport = fakeTransport()
    const handle = createLookupClient(transport).handle('rooms', 'tree')

    const [all, caldera, picked] = await Promise.all([
      handle.search('', signal),
      handle.search('caldera', signal),
      handle.resolve([11], signal),
    ])
    expect(all).toEqual(options)
    expect(caldera.map((o) => o.value)).toEqual([2, 21])
    expect(picked).toEqual([options[1]])
    expect(transport).toHaveBeenCalledTimes(1)
  })

  it('retries a list load that failed', async () => {
    const transport = fakeTransport()
    transport.mockRejectedValueOnce(new Error('offline'))
    const handle = createLookupClient(transport).handle('seasons', 'list')

    await expect(handle.search('', signal)).rejects.toThrow('offline')
    await expect(handle.search('', signal)).resolves.toEqual(options)
  })
})
