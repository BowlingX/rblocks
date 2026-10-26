import { describe, expect, it, vi } from 'vitest'

import { NetworkRequestError } from './network-request-error.js'
import { retryAfterOf } from './request-errors.js'
import { requestToken, TokenRequestError } from './token-request.js'

const NOW = Date.parse('2026-10-25T12:00:00Z')

let endpoints = 0

const refusal = (status: number, headers: Record<string, string> = {}) =>
  requestToken(
    'Token exchange',
    `https://auth.example/${++endpoints}/oauth2/token`,
    async () => new Response('not json', { status, headers }),
    () => NOW,
  ).then(
    () => {
      throw new Error('The token endpoint answered')
    },
    (error: unknown) => error as TokenRequestError,
  )

describe('requestToken', () => {
  it.each([
    [429, { 'retry-after': '3' }, 3000],
    [503, { 'retry-after': new Date(NOW + 10_000).toUTCString() }, 10_000],
    [429, { 'x-retry-after': '42' }, 42_000],
    [429, { 'retry-after': 'soon' }, null],
  ])('reads the wait a %i answer names in %o', async (status, headers, ms) => {
    expect((await refusal(status, headers)).retryAfterMs).toBe(ms)
  })

  it('names the wait in its message and survives a body that is no JSON', async () => {
    const error = await refusal(429, { 'x-retry-after': '1.5' })
    expect(error.message).toBe('Token exchange failed: 429, retry in 2 s')
    expect(error.oauthError).toBeNull()
  })

  it('turns a rejected fetch into a network error', async () => {
    await expect(
      requestToken('Token exchange', 'https://down.example/token', () =>
        Promise.reject(new TypeError('fetch failed')),
      ),
    ).rejects.toThrow(
      new NetworkRequestError('Token exchange', new TypeError('fetch failed')),
    )
  })
})

describe('retryAfterOf', () => {
  it('holds off rate limits, with a fallback when no wait was named', async () => {
    expect(retryAfterOf(await refusal(429))).toBe(5000)
    expect(retryAfterOf(await refusal(503, { 'retry-after': '2' }))).toBe(2000)
    expect(retryAfterOf(await refusal(400))).toBeNull()
    expect(retryAfterOf(new Error('other'))).toBeNull()
  })

  it.each([
    [429, 1],
    [503, 2],
  ])(
    'holds the endpoint after a %i only for a rate limit',
    async (status, sent) => {
      const send = vi.fn(
        async () =>
          new Response('', { status, headers: { 'retry-after': '60' } }),
      )
      const endpoint = `https://auth.example/${++endpoints}/oauth2/token`
      const ask = () =>
        requestToken('Token exchange', endpoint, send, () => NOW).catch(
          (error: unknown) => error,
        )
      await ask()

      expect(await ask()).toMatchObject({ status })
      expect(send).toHaveBeenCalledTimes(sent)
    },
  )
})
