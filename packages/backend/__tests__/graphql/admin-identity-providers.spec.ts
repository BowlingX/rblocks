import { beforeAll, describe, expect, test } from 'vitest'

import { graphql } from '#gql/gql.js'

import {
  FAKE_CLIENT_ID,
  FAKE_CLIENT_SECRET,
  FAKE_ISSUER,
  installFakeOidcIssuer,
} from '../helpers/fake-oidc.js'
import {
  createTestUser,
  getAuthPool,
  loginTestUser,
  runAuthenticatedGraphQLQuery,
  runGraphQLQuery,
  setup,
  setUserRole,
  uniqueId,
} from '../helpers/utils.js'

setup()
installFakeOidcIssuer()

const CreateProvider = graphql(`
  mutation AdminCreateProvider($input: IdentityProviderConfigInput!) {
    createIdentityProvider(input: $input) {
      identityProvider {
        rowId
        providerId
        displayName
        issuer
        clientId
        hasClientSecret
        scopes
        pkce
        discoveryEndpoint
        allowedDomains
        enabled
        callbackUrl
      }
    }
  }
`)

const UpdateProvider = graphql(`
  mutation AdminUpdateProvider(
    $id: String!
    $input: IdentityProviderConfigInput!
  ) {
    updateIdentityProvider(id: $id, input: $input) {
      identityProvider {
        clientId
        hasClientSecret
        displayName
      }
    }
  }
`)

const PublicProviders = graphql(`
  query PublicProviders {
    publicIdentityProviders {
      nodes {
        providerId
        displayName
      }
    }
    loginOptions {
      passwordSignInEnabled
    }
  }
`)

const SetEnabled = graphql(`
  mutation AdminSetProviderEnabled($id: String!, $enabled: Boolean!) {
    setIdentityProviderEnabled(input: { pId: $id, pEnabled: $enabled }) {
      result {
        enabled
      }
    }
  }
`)

let adminHeaders: Headers

beforeAll(async () => {
  const admin = await createTestUser(`${uniqueId('admin')}@example.com`)
  await setUserRole(admin.id, 'admin')
  adminHeaders = (await loginTestUser(admin.id)).headers
})

function providerInput(providerId: string) {
  return {
    providerId,
    displayName: 'Okta',
    issuer: FAKE_ISSUER,
    clientId: FAKE_CLIENT_ID,
    clientSecret: FAKE_CLIENT_SECRET,
    allowedDomains: ['Example.com'],
  }
}

describe('identity provider administration', () => {
  test('creates a provider from the discovery document and hides the secret', async () => {
    const providerId = uniqueId('okta')
    const result = await runAuthenticatedGraphQLQuery(
      CreateProvider,
      adminHeaders,
      {
        input: providerInput(providerId),
      },
    )
    expect(result.errors).toBeUndefined()
    expect(result.data?.createIdentityProvider?.identityProvider).toMatchObject(
      {
        providerId,
        clientId: FAKE_CLIENT_ID,
        hasClientSecret: true,
        scopes: ['openid', 'email', 'profile'],
        pkce: true,
        discoveryEndpoint: `${FAKE_ISSUER}/.well-known/openid-configuration`,
        allowedDomains: ['example.com'],
        enabled: true,
        callbackUrl: `http://localhost:9005/api/auth/sso/callback/${providerId}`,
      },
    )
    expect(JSON.stringify(result)).not.toContain(FAKE_CLIENT_SECRET)

    const { rows } = await getAuthPool().query<{
      config: Record<string, string>
    }>(
      `select "oidcConfig"::jsonb as config from "ssoProvider" where "providerId" = $1`,
      [providerId],
    )
    expect(rows[0]?.config).toMatchObject({
      tokenEndpoint: `${FAKE_ISSUER}/token`,
      jwksEndpoint: `${FAKE_ISSUER}/jwks`,
      clientSecret: FAKE_CLIENT_SECRET,
    })
  })

  test('an update without a secret keeps the stored one', async () => {
    const providerId = uniqueId('okta')
    const created = await runAuthenticatedGraphQLQuery(
      CreateProvider,
      adminHeaders,
      {
        input: providerInput(providerId),
      },
    )
    const id = created.data?.createIdentityProvider?.identityProvider?.rowId
    const { clientSecret, ...withoutSecret } = providerInput(providerId)
    const updated = await runAuthenticatedGraphQLQuery(
      UpdateProvider,
      adminHeaders,
      {
        id: id!,
        input: { ...withoutSecret, displayName: 'Okta Prod' },
      },
    )
    expect(updated.data?.updateIdentityProvider?.identityProvider).toEqual({
      clientId: FAKE_CLIENT_ID,
      hasClientSecret: true,
      displayName: 'Okta Prod',
    })
    const { rows } = await getAuthPool().query<{ secret: string }>(
      `select ("oidcConfig"::jsonb)->>'clientSecret' as secret from "ssoProvider" where id = $1`,
      [id],
    )
    expect(rows[0]?.secret).toBe(clientSecret)
  })

  test('rejects malformed provider ids and issuers', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CreateProvider,
      adminHeaders,
      {
        input: { ...providerInput('Bad Id'), issuer: 'ftp://x' },
      },
    )
    expect(result.errors).toHaveLength(1)
    const [error] = result.errors as Array<{
      extensions?: { code?: string; fieldErrors?: { path: string }[] }
    }>
    expect(error?.extensions?.code).toBe('INVALID_INPUT')
    expect(error?.extensions?.fieldErrors?.map((e) => e.path)).toEqual(
      expect.arrayContaining(['providerId', 'issuer']),
    )
  })

  test('rejects the provider id reserved for password accounts', async () => {
    const result = await runAuthenticatedGraphQLQuery(
      CreateProvider,
      adminHeaders,
      { input: providerInput('credential') },
    )
    const [error] = result.errors as Array<{
      extensions?: { code?: string; fieldErrors?: { path: string }[] }
    }>
    expect(error?.extensions?.code).toBe('INVALID_INPUT')
    expect(error?.extensions?.fieldErrors?.map((e) => e.path)).toEqual([
      'providerId',
    ])
  })

  test('the sign-in screen sees enabled providers without a session', async () => {
    const providerId = uniqueId('okta')
    const created = await runAuthenticatedGraphQLQuery(
      CreateProvider,
      adminHeaders,
      {
        input: providerInput(providerId),
      },
    )
    const id = created.data?.createIdentityProvider?.identityProvider?.rowId

    const before = await runGraphQLQuery({ query: PublicProviders })
    expect(before.data?.publicIdentityProviders?.nodes).toContainEqual({
      providerId,
      displayName: 'Okta',
    })
    expect(before.data?.loginOptions?.passwordSignInEnabled).toBe(true)

    await runAuthenticatedGraphQLQuery(SetEnabled, adminHeaders, {
      id: id!,
      enabled: false,
    })
    const after = await runGraphQLQuery({ query: PublicProviders })
    expect(after.data?.publicIdentityProviders?.nodes).not.toContainEqual(
      expect.objectContaining({ providerId }),
    )
  })

  test('is refused without user_manage', async () => {
    const member = await createTestUser(`${uniqueId('member')}@example.com`)
    const { headers } = await loginTestUser(member.id)
    const result = await runAuthenticatedGraphQLQuery(CreateProvider, headers, {
      input: providerInput(uniqueId('okta')),
    })
    expect(
      (result.errors as Array<{ extensions?: { code?: string } }>)[0]
        ?.extensions?.code,
    ).toBe('FORBIDDEN')
  })
})
