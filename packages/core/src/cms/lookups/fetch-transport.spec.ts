import { expect, it, onTestFinished, vi } from 'vitest'

import { createFetchLookupTransport } from './fetch-transport.js'

it('replaces a refused token once and retries', async () => {
  const answer = { options: [], complete: false }
  const route = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (_input, init) =>
      new Headers(init?.headers).get('authorization') === 'Bearer fresh'
        ? Response.json(answer)
        : Response.json({ error: 'Sign in to use lookups.' }, { status: 401 }),
    )
  onTestFinished(() => route.mockRestore())
  const tokens = {
    getAccessToken: vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce('stale')
      .mockResolvedValue('fresh'),
    invalidate: vi.fn(),
  }
  const transport = createFetchLookupTransport('/lookup', tokens)

  await expect(
    transport(
      { op: 'search', lookup: 'hotels', query: 'cal', limit: 5 },
      new AbortController().signal,
    ),
  ).resolves.toEqual(answer)
  expect(tokens.invalidate).toHaveBeenCalledOnce()
  expect(route).toHaveBeenCalledTimes(2)
})
