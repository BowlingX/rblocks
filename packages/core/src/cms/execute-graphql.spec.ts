import { parse } from 'graphql'
import { describe, expect, it, vi } from 'vitest'

import { executeGraphQL, GraphQLRequestError } from './execute-graphql.js'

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

  it('keeps the detail, field errors and reason of each error entry', async () => {
    const error = {
      message: 'taken',
      extensions: {
        code: 'INVALID_INPUT',
        detail: [{ itemId: 'a' }],
        fieldErrors: [{ path: 'title', message: 'Required' }],
        reason: 'Field title is not unique',
      },
    }
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(answer(200, { errors: [error] }))

    const failure = await executeGraphQL(query, {}, { fetchFn }).catch(
      (thrown: unknown) => thrown,
    )

    expect(failure).toBeInstanceOf(GraphQLRequestError)
    expect((failure as GraphQLRequestError).errors).toEqual([
      {
        message: 'taken',
        code: 'INVALID_INPUT',
        detail: [{ itemId: 'a' }],
        fieldErrors: [{ path: 'title', message: 'Required' }],
        reason: 'Field title is not unique',
      },
    ])
  })

  it('keeps the data answered next to errors out of serialized errors', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      answer(200, {
        data: { ok: 'partial' },
        errors: [{ message: 'denied', extensions: { code: 'FORBIDDEN' } }],
      }),
    )

    const failure = (await executeGraphQL(query, {}, { fetchFn }).catch(
      (thrown: unknown) => thrown,
    )) as GraphQLRequestError

    expect(failure.data).toEqual({ ok: 'partial' })
    expect(Object.keys(failure)).not.toContain('data')
  })
})
