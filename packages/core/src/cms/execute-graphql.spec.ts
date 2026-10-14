import { parse } from 'graphql'
import { describe, expect, it, vi } from 'vitest'

import { executeGraphQL } from './execute-graphql.js'

const query = parse('query { ok }')

const answer = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status })

describe('executeGraphQL', () => {
  it('replaces a refused token once and retries', async () => {
    const tokens = {
      getAccessToken: vi
        .fn()
        .mockResolvedValueOnce('stale')
        .mockResolvedValueOnce('fresh'),
      invalidate: vi.fn(),
    }
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(answer(401, {}))
      .mockResolvedValueOnce(answer(200, { data: { ok: true } }))

    const data = await executeGraphQL(query, {}, { tokens, fetchFn })

    expect(data).toEqual({ ok: true })
    expect(tokens.invalidate).toHaveBeenCalledWith('stale')
    expect(
      new Headers(fetchFn.mock.calls[1]![1]!.headers).get('authorization'),
    ).toBe('Bearer fresh')
  })
})
