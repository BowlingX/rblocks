import { SCOPE_BY_PERMISSION } from '@rblocks/core/auth-actions'
import { afterEach, describe, expect, test, vi } from 'vitest'

import type { ClientKeySource } from '#lib/oauth-clients/client-keys.js'

import {
  createClientCredentialsClient,
  createPrivateKeyJwtClient,
} from '#lib/oauth-clients/create-client.js'
import { ClientFieldError } from '#lib/oauth-clients/errors.js'
import { rotateClientSecret } from '#lib/oauth-clients/rotate-secret.js'
import { updateOauthClient } from '#lib/oauth-clients/update-client.js'

import {
  generateSigningKeys,
  requestClientToken,
  requestPrivateKeyJwtToken,
} from '../helpers/oauth.js'
import { getAuthPool, getTestApp, setup, uniqueId } from '../helpers/utils.js'

setup()

afterEach(() => {
  vi.restoreAllMocks()
})

async function jwtClient(keys: ClientKeySource) {
  return createPrivateKeyJwtClient(getAuthPool(), {
    clientId: uniqueId('jwt-client'),
    scopes: [SCOPE_BY_PERMISSION.publish_read],
    ...keys,
  })
}

async function tokenStatus(clientId: string, privateJwk: JsonWebKey) {
  return (await requestPrivateKeyJwtToken(getTestApp(), clientId, privateJwk))
    .status
}

function serveJwks(url: string, jwks: unknown) {
  const upstream = globalThis.fetch
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) =>
    String(input) === url
      ? Promise.resolve(Response.json(jwks))
      : upstream(input, init),
  )
}

describe('private_key_jwt machine clients', () => {
  test('get tokens with a signed assertion and hold no secret to use instead', async () => {
    const keys = await generateSigningKeys()
    const { clientId, clientSecret } = await jwtClient({ jwks: keys.publicJwk })

    expect(clientSecret).toBeNull()
    const response = await requestPrivateKeyJwtToken(
      getTestApp(),
      clientId,
      keys.privateJwk,
    )
    expect(response.status).toBe(200)
    expect(
      (
        await requestClientToken(
          getTestApp(),
          { clientId, clientSecret: 'guessed' },
          { grant_type: 'client_credentials' },
        )
      ).status,
    ).not.toBe(200)
    expect(await rotateClientSecret(getAuthPool(), clientId)).toEqual({
      status: 'no_secret',
    })
  })

  test('rotate keys by replacing the public set', async () => {
    const [before, after] = await Promise.all([
      generateSigningKeys(),
      generateSigningKeys(),
    ])
    const { clientId } = await jwtClient({
      jwks: { keys: [before.publicJwk] },
    })

    await updateOauthClient(getAuthPool(), clientId, {
      jwks: { keys: [after.publicJwk] },
    })

    expect(await tokenStatus(clientId, before.privateJwk)).not.toBe(200)
    expect(await tokenStatus(clientId, after.privateJwk)).toBe(200)
  })

  test('fetch the public set from a trusted JWKS URL in place of stored keys', async () => {
    const [stored, served] = await Promise.all([
      generateSigningKeys(),
      generateSigningKeys(),
    ])
    const jwksUri = `https://keys.rblocks.test/${uniqueId('jwks')}.json`
    serveJwks(jwksUri, { keys: [served.publicJwk] })
    const { clientId } = await jwtClient({ jwks: stored.publicJwk })

    await updateOauthClient(getAuthPool(), clientId, { jwksUri })

    expect(await tokenStatus(clientId, stored.privateJwk)).not.toBe(200)
    expect(await tokenStatus(clientId, served.privateJwk)).toBe(200)
  })

  test('refuse a JWKS URL the token endpoint would not fetch', async () => {
    const keys = await generateSigningKeys()
    for (const source of [
      { jwksUri: 'http://keys.rblocks.test/jwks.json' },
      { jwksUri: 'https://127.0.0.1/jwks.json' },
      { jwksUri: 'https://keys.rblocks.test/jwks.json', jwks: keys.publicJwk },
    ]) {
      await expect(jwtClient(source)).rejects.toMatchObject({
        field: 'jwksUri',
      })
    }
  })

  test('refuse private keys, and keys for a client that holds a secret', async () => {
    const keys = await generateSigningKeys()
    await expect(jwtClient({ jwks: keys.privateJwk })).rejects.toThrow(
      ClientFieldError,
    )

    const withSecret = await createClientCredentialsClient(getAuthPool(), {
      clientId: uniqueId('secret-client'),
    })
    await expect(
      updateOauthClient(getAuthPool(), withSecret.clientId, {
        jwks: keys.publicJwk,
      }),
    ).rejects.toThrow(ClientFieldError)
  })
})
