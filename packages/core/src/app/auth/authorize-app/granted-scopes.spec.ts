import { describe, expect, it } from 'vitest'

import type { Permission } from '#gql/graphql.js'

import { permissionsForScopeString } from '#auth-actions'

import {
  canGrant,
  conveysAuthority,
  extraScopes,
  grantableScopes,
  resolveScopeGrants,
} from './granted-scopes.js'

describe('resolveScopeGrants', () => {
  it('marks scopes the user holds as grantable', () => {
    expect(resolveScopeGrants(['content:read'], ['content_read'])).toEqual([
      { scope: 'content:read', grantable: true, kind: 'permission' },
    ])
  })

  it('withholds scopes outside the user permissions', () => {
    const grants = resolveScopeGrants(
      ['content:read', 'document:publish'],
      ['content_read'],
    )
    expect(grants).toEqual([
      { scope: 'content:read', grantable: true, kind: 'permission' },
      { scope: 'document:publish', grantable: false, kind: 'permission' },
    ])
  })

  it('withholds scopes that map to no known permission', () => {
    expect(
      resolveScopeGrants(['made:up'], ['content_read', 'content_write']),
    ).toEqual([{ scope: 'made:up', grantable: false, kind: 'permission' }])
  })

  it('grants identity scopes to a user who holds no permissions', () => {
    expect(resolveScopeGrants(['openid', 'profile', 'email'], [])).toEqual([
      { scope: 'openid', grantable: true, kind: 'identity' },
      { scope: 'profile', grantable: true, kind: 'identity' },
      { scope: 'email', grantable: true, kind: 'identity' },
    ])
  })

  it('never turns an identity scope into a permission', () => {
    expect(permissionsForScopeString('openid profile email')).toEqual([])
  })

  it('grants offline_access to a user who holds no permissions', () => {
    expect(resolveScopeGrants(['offline_access'], [])).toEqual([
      { scope: 'offline_access', grantable: true, kind: 'session' },
    ])
  })

  it('never turns offline_access into a permission', () => {
    expect(permissionsForScopeString('offline_access')).toEqual([])
  })

  it('preserves the order the application requested', () => {
    const requested = [
      'asset:write',
      'content:read',
      'offline_access',
      'audit:read',
    ]
    expect(
      resolveScopeGrants(requested, ['content_read', 'asset_write']).map(
        (grant) => grant.scope,
      ),
    ).toEqual(requested)
  })
})

describe('conveysAuthority', () => {
  it('is true when the user can delegate a permission', () => {
    expect(
      conveysAuthority(
        resolveScopeGrants(
          ['content:read', 'offline_access'],
          ['content_read'],
        ),
      ),
    ).toBe(true)
  })

  it('is false when offline_access is all that is grantable', () => {
    expect(
      conveysAuthority(
        resolveScopeGrants(
          ['content:write', 'offline_access'],
          ['content_read'],
        ),
      ),
    ).toBe(false)
  })

  it('is false for a request made up of durations alone', () => {
    expect(conveysAuthority(resolveScopeGrants(['offline_access'], []))).toBe(
      false,
    )
  })
})

describe('canGrant', () => {
  it('is true for a sign-in that asks for an identity only', () => {
    expect(canGrant(resolveScopeGrants(['openid', 'email'], []))).toBe(true)
  })

  it('is false for a request made up of durations alone', () => {
    expect(canGrant(resolveScopeGrants(['offline_access'], []))).toBe(false)
  })

  it('is false when the user holds none of the permissions asked for', () => {
    expect(canGrant(resolveScopeGrants(['audit:read'], ['content_read']))).toBe(
      false,
    )
  })
})

describe('grantableScopes', () => {
  it('keeps only what the user can delegate', () => {
    const grants = resolveScopeGrants(
      ['content:read', 'content:write', 'audit:read'],
      ['content_read', 'content_write'],
    )
    expect(grantableScopes(grants)).toEqual(['content:read', 'content:write'])
  })

  it('keeps offline_access so it starts ticked', () => {
    const grants = resolveScopeGrants(
      ['content:read', 'offline_access'],
      ['content_read'],
    )
    expect(grantableScopes(grants)).toEqual(['content:read', 'offline_access'])
  })

  it('is empty when the user holds nothing that was asked for', () => {
    expect(
      grantableScopes(resolveScopeGrants(['audit:read'], ['content_read'])),
    ).toEqual([])
  })
})

describe('extraScopes', () => {
  const CLIENT = [
    'content:read',
    'content:write',
    'user:manage',
    'openid',
    'offline_access',
  ]
  const EDITOR: Permission[] = ['content_read', 'content_write']

  it('offers held permission scopes the client may receive but did not request', () => {
    const grants = resolveScopeGrants(['content:read'], EDITOR)
    expect(extraScopes(grants, EDITOR, CLIENT)).toEqual(['content:write'])
  })

  it('never offers scopes the user does not hold', () => {
    const grants = resolveScopeGrants(['content:read'], ['content_read'])
    expect(extraScopes(grants, ['content_read'], CLIENT)).toEqual([])
  })

  it('never offers identity or refresh scopes', () => {
    const grants = resolveScopeGrants(['content:read'], EDITOR)
    expect(extraScopes(grants, EDITOR, ['openid', 'offline_access'])).toEqual(
      [],
    )
  })

  it('offers nothing on a sign-in', () => {
    const grants = resolveScopeGrants(['openid', 'profile'], EDITOR)
    expect(extraScopes(grants, EDITOR, CLIENT)).toEqual([])
  })
})
