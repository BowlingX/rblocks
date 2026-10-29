import { parse } from 'graphql'
import { describe, expect, it, vi } from 'vitest'

import { executeGraphQL, GraphQLRequestError } from './execute-graphql.js'

const query = parse('query { ok }')

const answer = (status: number, body: object) =>
  new Response(JSON.stringify(body), { status })

const failureOf = async (response: Response) =>
  (await executeGraphQL(
    query,
    {},
    {
      fetchFn: vi.fn<typeof fetch>().mockResolvedValue(response),
    },
  ).catch((thrown: unknown) => thrown)) as GraphQLRequestError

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
    const failure = await failureOf(answer(200, { errors: [error] }))

    expect(failure).toBeInstanceOf(GraphQLRequestError)
    expect(failure.errors).toEqual([
      {
        message: 'taken',
        code: 'INVALID_INPUT',
        detail: [{ itemId: 'a' }],
        fieldErrors: [{ path: 'title', message: 'Required' }],
        reason: 'Field title is not unique',
      },
    ])
  })

  it('keeps the error entries of a refused request', async () => {
    const failure = await failureOf(
      answer(401, {
        errors: [
          null,
          { message: 'Enrol first', extensions: { code: 'UNAUTHENTICATED' } },
        ],
      }),
    )

    expect(failure.status).toBe(401)
    expect(failure.errors).toMatchObject([
      { message: 'Enrol first', code: 'UNAUTHENTICATED' },
    ])
  })

  it('leaves the entries of a transient answer out, so it stays classified by its status', async () => {
    const failure = await failureOf(
      answer(503, {
        errors: [{ message: 'down', extensions: { code: 'UNAUTHENTICATED' } }],
      }),
    )

    expect(failure.status).toBe(503)
    expect(failure.errors).toEqual([])
  })

  it('answers a failed request that is no GraphQL response without entries', async () => {
    const failure = await failureOf(
      new Response('<h1>Bad Gateway</h1>', { status: 502 }),
    )

    expect(failure.status).toBe(502)
    expect(failure.errors).toEqual([])
  })

  it('keeps the data answered next to errors out of serialized errors', async () => {
    const failure = await failureOf(
      answer(200, {
        data: { ok: 'partial' },
        errors: [{ message: 'denied', extensions: { code: 'FORBIDDEN' } }],
      }),
    )

    expect(failure.data).toEqual({ ok: 'partial' })
    expect(Object.keys(failure)).not.toContain('data')
  })
})
