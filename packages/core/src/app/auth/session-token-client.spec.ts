import { expect, it, vi } from 'vitest'

import { createSessionTokenClient } from './session-token-client.js'

function jwt(claims: object) {
  const encode = (value: object) =>
    btoa(JSON.stringify(value)).replaceAll('=', '')
  return `${encode({ alg: 'EdDSA' })}.${encode(claims)}.signature`
}

it('reuses the session token for its own lifetime, whatever the local clock says', async () => {
  const first = jwt({ iat: 1000, exp: 1900 })
  const second = jwt({ iat: 2000, exp: 2900 })
  const token = vi
    .fn()
    .mockResolvedValueOnce({ token: first })
    .mockResolvedValueOnce({ token: second })
  let now = 5_000_000
  const client = createSessionTokenClient({ token }, () => now)

  await expect(client.getAccessToken()).resolves.toBe(first)
  now += 830_000
  await expect(client.getAccessToken()).resolves.toBe(first)
  now += 20_000
  await expect(client.getAccessToken()).resolves.toBe(second)
  expect(token).toHaveBeenCalledTimes(2)
})

it('hands out a token with an unreadable payload without caching it', async () => {
  const token = vi
    .fn()
    .mockResolvedValue({ token: 'header.not-json.signature' })
  const client = createSessionTokenClient({ token })

  await expect(client.getAccessToken()).resolves.toBe(
    'header.not-json.signature',
  )
  await client.getAccessToken()
  expect(token).toHaveBeenCalledTimes(2)
})
