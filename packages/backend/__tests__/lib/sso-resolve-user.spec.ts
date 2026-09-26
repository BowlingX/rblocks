import type { SSOUserResolutionInput } from '@better-auth/sso'

import { SsoSignInError } from '@rblocks/core/auth-actions'
import { describe, expect, test, vi } from 'vitest'

import { createResolveUser, mappedRole } from '#lib/sso/resolve-user.js'

type Row = Record<string, unknown>

interface FakeTables {
  ssoProvider?: Row[]
  user?: Row[]
  account?: Row[]
}

function fakeDatabase(tables: FakeTables) {
  const updates: Array<{ model: string; update: Row }> = []
  const rowsOf = (model: string) =>
    (tables as Record<string, Row[]>)[model] ?? []
  const matches =
    (where: Array<{ field: string; value: unknown }>) => (row: Row) =>
      where.every((clause) => row[clause.field] === clause.value)
  const database = {
    findOne: async ({ model, where }: { model: string; where: never[] }) =>
      rowsOf(model).find(matches(where)) ?? null,
    findMany: async ({ model, where }: { model: string; where: never[] }) =>
      rowsOf(model).filter(matches(where)),
    update: async ({ model, update }: { model: string; update: Row }) => {
      updates.push({ model, update })
      return null
    },
  }
  return { database, updates }
}

function fakePool(error?: Error) {
  const queries: Array<{ text: string; values: unknown[] }> = []
  const pool = {
    query: async (text: string, values: unknown[]) => {
      queries.push({ text, values })
      if (error) throw error
      return { rows: [] }
    },
  }
  return { pool, queries }
}

function input(overrides: Partial<SSOUserResolutionInput> = {}) {
  return {
    protocol: 'oidc',
    providerId: 'okta',
    accountKey: { issuer: 'https://okta.example.com', accountId: 'sub-1' },
    providerUser: {
      email: 'Ada@Example.com',
      emailVerified: true,
      name: 'Ada',
    },
    providerClaims: {},
    verifiedIdTokenClaims: { email_verified: true },
    providerReference: {
      providerId: 'okta',
      source: { type: 'persisted', recordId: 'okta' },
      authenticationConfigurationFingerprint: 'fp',
    },
    ...overrides,
  } as SSOUserResolutionInput
}

const provider = {
  providerId: 'okta',
  enabled: true,
  allowedDomains: [] as string[],
  roleMapping: null as unknown,
}
const ada = {
  id: 'u1',
  email: 'ada@example.com',
  role: 'user',
  banned: false,
  banExpires: null,
  emailVerified: true,
}

async function resolve(
  tables: FakeTables,
  overrides?: Partial<SSOUserResolutionInput>,
  roleWriteError?: Error,
) {
  const { database, updates } = fakeDatabase(tables)
  const { pool, queries } = fakePool(roleWriteError)
  const result = await createResolveUser(pool as never)(input(overrides), {
    database,
  } as never)
  return { result, updates, queries }
}

describe('resolveUser', () => {
  test('links an existing user by email, case-insensitively', async () => {
    const { result } = await resolve({ ssoProvider: [provider], user: [ada] })
    expect(result).toEqual({
      action: 'link',
      userId: 'u1',
      profile: 'preserve',
    })
  })

  test('prefers an already linked account over the email', async () => {
    const { result } = await resolve({
      ssoProvider: [provider],
      user: [ada, { ...ada, id: 'u2', email: 'other@example.com' }],
      account: [{ providerId: 'okta', accountId: 'sub-1', userId: 'u2' }],
    })
    expect(result).toMatchObject({ action: 'link', userId: 'u2' })
  })

  test('refuses to claim an account by an email the provider has not verified', async () => {
    const { result } = await resolve(
      { ssoProvider: [provider], user: [ada] },
      { verifiedIdTokenClaims: { email_verified: false } },
    )
    expect(result).toMatchObject({
      action: 'reject',
      code: SsoSignInError.EmailNotVerified,
    })
  })

  test('rejects unknown identities instead of creating users', async () => {
    const { result } = await resolve({ ssoProvider: [provider], user: [] })
    expect(result).toMatchObject({
      action: 'reject',
      code: SsoSignInError.NoMatchingAccount,
    })
  })

  test('never signs anyone in as a machine client identity', async () => {
    const { result } = await resolve({
      ssoProvider: [provider],
      user: [{ ...ada, role: 'service' }],
    })
    expect(result).toMatchObject({
      action: 'reject',
      code: SsoSignInError.NoMatchingAccount,
    })
  })

  test('rejects disabled providers', async () => {
    const { result } = await resolve({
      ssoProvider: [{ ...provider, enabled: false }],
      user: [ada],
    })
    expect(result).toMatchObject({
      action: 'reject',
      code: SsoSignInError.ProviderDisabled,
    })
  })

  test('rejects emails outside the allowed domains', async () => {
    const { result } = await resolve({
      ssoProvider: [{ ...provider, allowedDomains: ['corp.example'] }],
      user: [ada],
    })
    expect(result).toMatchObject({
      action: 'reject',
      code: SsoSignInError.EmailDomainNotAllowed,
    })
  })

  test('rejects banned users', async () => {
    const { result } = await resolve({
      ssoProvider: [provider],
      user: [{ ...ada, banned: true, banExpires: null }],
    })
    expect(result).toMatchObject({
      action: 'reject',
      code: SsoSignInError.UserBanned,
    })
  })

  test('lets an expired ban through', async () => {
    const { result } = await resolve({
      ssoProvider: [provider],
      user: [{ ...ada, banned: true, banExpires: new Date(Date.now() - 1000) }],
    })
    expect(result).toMatchObject({ action: 'link' })
  })

  test('applies the role mapping on every sign-in', async () => {
    const { result, queries } = await resolve(
      {
        ssoProvider: [
          {
            ...provider,
            roleMapping: { claim: 'groups', map: { editors: 'publisher' } },
          },
        ],
        user: [ada],
      },
      {
        verifiedIdTokenClaims: {
          email_verified: true,
          groups: ['staff', 'editors'],
        },
      } as never,
    )
    expect(result).toMatchObject({ action: 'link' })
    expect(queries).toEqual([
      {
        text: 'select app_private.set_user_role($1, $2)',
        values: ['u1', 'publisher'],
      },
    ])
  })

  // `app_private.set_user_role` raises BL008 rather than demoting the last
  // active admin; the sign-in itself must still go through.
  test('signs in when the database refuses the mapped role', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { result, queries } = await resolve(
      {
        ssoProvider: [
          {
            ...provider,
            roleMapping: { claim: 'groups', map: {}, default: 'user' },
          },
        ],
        user: [{ ...ada, role: 'admin' }],
      },
      {
        verifiedIdTokenClaims: { email_verified: true, groups: [] },
      } as never,
      Object.assign(new Error('At least one active admin must remain'), {
        code: 'BL008',
      }),
    )
    expect(queries).toHaveLength(1)
    expect(result).toMatchObject({ action: 'link' })
  })

  test('marks an invited user verified when the provider asserts the email', async () => {
    const { updates } = await resolve({
      ssoProvider: [provider],
      user: [{ ...ada, emailVerified: false }],
    })
    expect(updates).toEqual([
      {
        model: 'user',
        update: expect.objectContaining({ emailVerified: true }),
      },
    ])
  })
})

describe('mappedRole', () => {
  const mapping = {
    claim: 'roles',
    map: { 'cms-admin': 'admin', 'cms-editor': 'publisher' },
    default: 'user',
  } as const

  test('picks the highest matching role', () => {
    expect(mappedRole(mapping, { roles: ['cms-editor', 'cms-admin'] })).toBe(
      'admin',
    )
  })

  test('accepts a scalar claim', () => {
    expect(mappedRole(mapping, { roles: 'cms-editor' })).toBe('publisher')
  })

  test('falls back to the default role', () => {
    expect(mappedRole(mapping, { roles: ['guest'] })).toBe('user')
    expect(mappedRole({ ...mapping, default: undefined }, {})).toBeNull()
  })
})
