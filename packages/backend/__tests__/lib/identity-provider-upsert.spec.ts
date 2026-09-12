import { describe, expect, test } from 'vitest'

import {
  listIdentityProviders,
  readProviderRow,
  setIdentityProviderEnabled,
  toProvider,
  upsertIdentityProvider,
} from '#lib/sso/identity-providers.js'

import {
  FAKE_CLIENT_ID,
  FAKE_CLIENT_SECRET,
  FAKE_ISSUER,
  installFakeOidcIssuer,
} from '../helpers/fake-oidc.js'
import { getAuthPool, setup, uniqueId } from '../helpers/utils.js'

setup()
installFakeOidcIssuer()

function spec(providerId: string) {
  return {
    providerId,
    displayName: 'Okta',
    issuer: FAKE_ISSUER,
    clientId: FAKE_CLIENT_ID,
    clientSecret: FAKE_CLIENT_SECRET,
    allowedDomains: ['example.com'],
  }
}

async function upsert(
  input: Parameters<typeof upsertIdentityProvider>[1],
  options?: { replace: boolean },
) {
  const pool = getAuthPool()
  const stored = await readProviderRow(pool, input.providerId)
  return upsertIdentityProvider(pool, input, stored, options)
}

async function readProvider(providerId: string) {
  const row = await readProviderRow(getAuthPool(), providerId)
  return row && toProvider(row)
}

async function storedConfig(providerId: string) {
  const row = await readProviderRow(getAuthPool(), providerId)
  return row?.cfg ?? null
}

describe('upsertIdentityProvider', () => {
  test('registers a provider with the endpoints of its discovery document', async () => {
    const providerId = uniqueId('idp')

    const result = await upsert(spec(providerId))

    expect(result.created).toBe(true)
    expect(result.provider).toMatchObject({
      displayName: 'Okta',
      issuer: FAKE_ISSUER,
      clientId: FAKE_CLIENT_ID,
      hasClientSecret: true,
      allowedDomains: ['example.com'],
      pkce: true,
      enabled: true,
    })
    expect(await storedConfig(providerId)).toMatchObject({
      authorizationEndpoint: `${FAKE_ISSUER}/authorize`,
      jwksEndpoint: `${FAKE_ISSUER}/jwks`,
    })
  })

  test('keeps the stored secret and discovered endpoints when an update omits them', async () => {
    const providerId = uniqueId('idp')
    await upsert(spec(providerId))

    const result = await upsert({
      ...spec(providerId),
      clientSecret: undefined,
      displayName: 'Okta production',
      allowedDomains: [],
    })

    expect(result.created).toBe(false)
    expect(await storedConfig(providerId)).toMatchObject({
      clientSecret: FAKE_CLIENT_SECRET,
      authorizationEndpoint: `${FAKE_ISSUER}/authorize`,
    })
    expect(result.provider).toMatchObject({
      displayName: 'Okta production',
      allowedDomains: [],
      hasClientSecret: true,
    })
  })

  test('leaves an existing provider alone when replacing is refused', async () => {
    const providerId = uniqueId('idp')
    await upsert(spec(providerId))

    const result = await upsert(
      { ...spec(providerId), displayName: 'Someone else' },
      { replace: false },
    )

    expect(result).toEqual({ provider: null, created: false })
    expect((await readProvider(providerId))?.displayName).toBe('Okta')
  })

  test('reads a provider whose config was never written', async () => {
    const providerId = uniqueId('idp')
    await getAuthPool().query(
      `insert into "ssoProvider" (id, issuer, "providerId", domain, "displayName")
       values ($1, 'https://saml.example.com', $1, 'saml.example.com', 'SAML')`,
      [providerId],
    )

    expect(await readProvider(providerId)).toMatchObject({
      clientId: '',
      hasClientSecret: false,
      scopes: [],
      allowedDomains: [],
    })
    expect(
      (await listIdentityProviders(getAuthPool())).map(
        (provider) => provider.providerId,
      ),
    ).toContain(providerId)
  })

  test('lists providers and toggles sign-in through one', async () => {
    const providerId = uniqueId('idp')
    await upsert(spec(providerId))

    expect(
      await setIdentityProviderEnabled(getAuthPool(), providerId, false),
    ).toBe(true)
    expect((await readProvider(providerId))?.enabled).toBe(false)
    expect(
      await setIdentityProviderEnabled(
        getAuthPool(),
        uniqueId('missing'),
        true,
      ),
    ).toBe(false)
  })
})
