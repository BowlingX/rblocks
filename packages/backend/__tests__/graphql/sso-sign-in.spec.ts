import { SsoSignInError } from '@rblocks/core/auth-actions'
import { describe, expect, test } from 'vitest'

import { config } from '#config.js'

import {
  FAKE_CLIENT_ID,
  FAKE_CLIENT_SECRET,
  FAKE_ISSUER,
  SSO_CALLBACK_URL,
  SSO_ERROR_URL,
  signInWithSso,
  installFakeOidcIssuer,
} from '../helpers/fake-oidc.js'
import {
  createInvitee,
  createInviteToken,
  createTestUser,
  getAuthPool,
  getTestApp,
  getTestAuth,
  loginTestUser,
  resetPasswordWithToken,
  setup,
  setUserRole,
  uniqueId,
} from '../helpers/utils.js'

setup()
const issuer = installFakeOidcIssuer()

async function seedProvider(
  providerId: string,
  options: {
    enabled?: boolean
    allowedDomains?: string[]
    roleMapping?: unknown
  } = {},
) {
  await getAuthPool().query(
    `insert into "ssoProvider" (id, issuer, "oidcConfig", "providerId", domain, "displayName", enabled, "allowedDomains", "roleMapping")
     values ($1, $2, $3, $1, 'example.com', $1, $4, $5::jsonb, $6::jsonb)`,
    [
      providerId,
      FAKE_ISSUER,
      JSON.stringify({
        issuer: FAKE_ISSUER,
        clientId: FAKE_CLIENT_ID,
        clientSecret: FAKE_CLIENT_SECRET,
        pkce: true,
        scopes: ['openid', 'email', 'profile'],
        discoveryEndpoint: `${FAKE_ISSUER}/.well-known/openid-configuration`,
        authorizationEndpoint: `${FAKE_ISSUER}/authorize`,
        tokenEndpoint: `${FAKE_ISSUER}/token`,
        jwksEndpoint: `${FAKE_ISSUER}/jwks`,
        tokenEndpointAuthentication: 'client_secret_basic',
      }),
      options.enabled ?? true,
      JSON.stringify(options.allowedDomains ?? []),
      options.roleMapping ? JSON.stringify(options.roleMapping) : null,
    ],
  )
  return providerId
}

function errorOf(location: string | null) {
  const url = new URL(location ?? 'http://invalid')
  return {
    error: url.searchParams.get('error'),
    base: `${url.origin}${url.pathname}`,
  }
}

async function accountRows(userId: string) {
  const { rows } = await getAuthPool().query<{
    providerId: string
    accountId: string
  }>(
    `select "providerId", "accountId" from "account"
     where "userId" = $1 and "providerId" <> 'credential' order by "providerId"`,
    [userId],
  )
  return rows
}

describe('sign-in through an identity provider', () => {
  test('links an invited user by email and opens a session', async () => {
    const providerId = await seedProvider(uniqueId('okta'))
    const email = `${uniqueId('ada')}@example.com`
    const { user } = await getTestAuth().api.createUser({
      body: { email, name: 'Ada' },
    })

    const result = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({ sub: 'ada-1', email: email.toUpperCase() }),
    )
    expect(result.status).toBe(302)
    expect(result.location).toBe(SSO_CALLBACK_URL)
    expect(result.cookies).toContain('rblocks.session_token=')

    const session = await getTestAuth().api.getSession({
      headers: new Headers({ cookie: result.cookies }),
    })
    expect(session?.user.id).toBe(user.id)
    expect(session?.user.emailVerified).toBe(true)
    expect(await accountRows(user.id)).toEqual([
      { providerId, accountId: 'ada-1' },
    ])
  })

  test('opens a stale session when the ID token proves no recent authentication', async () => {
    const providerId = await seedProvider(uniqueId('okta'))
    const email = `${uniqueId('silent')}@example.com`
    await getTestAuth().api.createUser({ body: { email, name: 'Silent' } })

    const result = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({ sub: 'silent-1', email }),
    )
    const session = await getTestAuth().api.getSession({
      headers: new Headers({ cookie: result.cookies }),
    })
    const age = Date.now() - new Date(session!.session.createdAt).getTime()
    expect(age).toBeGreaterThanOrEqual(config.SESSION_FRESH_AGE * 1000)
  })

  test('linking an identity voids a pending invitation link', async () => {
    const providerId = await seedProvider(uniqueId('okta'))
    const email = `${uniqueId('invitee')}@example.com`
    const user = await createInvitee(email)
    const token = await createInviteToken(user.id)

    const signIn = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({ sub: 'invitee-1', email }),
    )
    expect(signIn.location).toBe(SSO_CALLBACK_URL)

    expect((await resetPasswordWithToken(token)).status).toBe(400)
  })

  test('rejects identities that match no user', async () => {
    const providerId = await seedProvider(uniqueId('okta'))
    const result = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({
        sub: 'ghost',
        email: `${uniqueId('ghost')}@example.com`,
      }),
    )
    expect(result.status).toBe(302)
    expect(errorOf(result.location)).toEqual({
      error: SsoSignInError.NoMatchingAccount,
      base: new URL(SSO_ERROR_URL).origin + '/rblocks/editor',
    })
    expect(new URL(result.location!).searchParams.get('auth-action')).toBe(
      'sso-error',
    )
  })

  test('rejects emails outside the allowed domains', async () => {
    const providerId = await seedProvider(uniqueId('okta'), {
      allowedDomains: ['corp.example'],
    })
    const email = `${uniqueId('bob')}@example.com`
    await createTestUser(email)
    const result = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({ sub: 'bob-1', email }),
    )
    expect(errorOf(result.location).error).toBe(
      SsoSignInError.EmailDomainNotAllowed,
    )
  })

  test('rejects banned users before a session exists', async () => {
    const providerId = await seedProvider(uniqueId('okta'))
    const email = `${uniqueId('ban')}@example.com`
    const user = await createTestUser(email)
    await getAuthPool().query(`update "user" set banned = true where id = $1`, [
      user.id,
    ])
    const result = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({ sub: 'ban-1', email }),
    )
    expect(errorOf(result.location).error).toBe(SsoSignInError.UserBanned)
  })

  test('refuses disabled providers before redirecting to the issuer', async () => {
    const providerId = await seedProvider(uniqueId('okta'), { enabled: false })
    const result = await signInWithSso(getTestApp(), providerId, 'unused')
    expect(result.status).toBe(403)
    expect(result.body).toMatchObject({ code: SsoSignInError.ProviderDisabled })
  })

  test('applies the role mapping on every sign-in and keeps the account binding', async () => {
    const providerId = await seedProvider(uniqueId('okta'), {
      roleMapping: {
        claim: 'groups',
        map: { editors: 'publisher' },
        default: 'user',
      },
    })
    const email = `${uniqueId('eve')}@example.com`
    const user = await createTestUser(email)

    const first = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({
        sub: 'eve-1',
        email,
        claims: { groups: ['editors'] },
      }),
    )
    expect(first.location).toBe(SSO_CALLBACK_URL)
    let { rows } = await getAuthPool().query(
      `select role from "user" where id = $1`,
      [user.id],
    )
    expect(rows[0]?.role).toBe('publisher')

    const second = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({
        sub: 'eve-1',
        email: `${uniqueId('renamed')}@example.com`,
        claims: { groups: [] },
      }),
    )
    expect(second.location).toBe(SSO_CALLBACK_URL)
    ;({ rows } = await getAuthPool().query(
      `select role from "user" where id = $1`,
      [user.id],
    ))
    expect(rows[0]?.role).toBe('user')
    expect(await accountRows(user.id)).toEqual([
      { providerId, accountId: 'eve-1' },
    ])
  })

  test('never signs a connecting user in as somebody else', async () => {
    const providerId = await seedProvider(uniqueId('okta'))
    const victimEmail = `${uniqueId('victim')}@example.com`
    await createTestUser(victimEmail)
    const attacker = await createTestUser(`${uniqueId('attacker')}@example.com`)
    await setUserRole(attacker.id, 'user')
    const { headers } = await loginTestUser(attacker.id)

    const result = await signInWithSso(
      getTestApp(),
      providerId,
      issuer.issueCode({ sub: 'victim-1', email: victimEmail }),
      {
        headers: { cookie: headers.get('cookie') ?? '' },
      },
    )
    expect(errorOf(result.location).error).toBe(SsoSignInError.IdentityMismatch)
  })
})
