import { describe, expect, it } from 'vitest'

import {
  isAuthorizeRedirect,
  parseAuthorizeRequest,
} from './authorize-request.js'

const SIGNED =
  '?client_id=abc&redirect_uri=http%3A%2F%2Flocalhost%2Fcb&scope=cms%3Aread+cms%3Awrite&sig=deadbeef'

describe('isAuthorizeRedirect', () => {
  it('accepts a query carrying both client_id and sig', () => {
    expect(isAuthorizeRedirect(SIGNED)).toBe(true)
  })

  it('rejects a query without a signature', () => {
    expect(isAuthorizeRedirect('?client_id=abc')).toBe(false)
  })

  it('rejects a query without a client', () => {
    expect(isAuthorizeRedirect('?sig=deadbeef')).toBe(false)
  })

  it('rejects an unrelated query', () => {
    expect(isAuthorizeRedirect('?token=abc&auth-action=password-reset')).toBe(
      false,
    )
  })

  it('rejects an empty query', () => {
    expect(isAuthorizeRedirect('')).toBe(false)
  })
})

describe('parseAuthorizeRequest', () => {
  it('reads the client and requested scopes', () => {
    expect(parseAuthorizeRequest(SIGNED)).toMatchObject({
      clientId: 'abc',
      scopes: ['cms:read', 'cms:write'],
    })
  })

  it('forwards the query verbatim without the leading question mark', () => {
    expect(parseAuthorizeRequest(SIGNED)?.oauthQuery).toBe(SIGNED.slice(1))
  })

  it('accepts a query that has no leading question mark', () => {
    const raw = SIGNED.slice(1)
    expect(parseAuthorizeRequest(raw)?.oauthQuery).toBe(raw)
  })

  it('reads the account the client expects', () => {
    const query = `${SIGNED}&login_hint=ada%2Brblocks%40example.com`
    expect(parseAuthorizeRequest(query)?.loginHint).toBe(
      'ada+rblocks@example.com',
    )
    expect(parseAuthorizeRequest(SIGNED)?.loginHint).toBeUndefined()
  })

  it('reports no scopes when the request omits them', () => {
    expect(parseAuthorizeRequest('?client_id=abc&sig=x')?.scopes).toEqual([])
  })

  it('reads the redirect target from the signed query', () => {
    const query =
      '?client_id=abc&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fauth_callback&sig=x'
    expect(parseAuthorizeRequest(query)).toMatchObject({
      redirect: { kind: 'web', host: 'claude.ai' },
    })
  })

  it('flags loopback redirect targets', () => {
    expect(parseAuthorizeRequest(SIGNED)).toMatchObject({
      redirect: { kind: 'loopback' },
    })
  })

  it('names the scheme of an app redirect, never the host it can choose freely', () => {
    const search =
      '?client_id=abc&redirect_uri=evil%3A%2F%2Fclaude.ai%2Fcallback&sig=x'
    expect(parseAuthorizeRequest(search)?.redirect).toEqual({
      kind: 'app',
      scheme: 'evil',
    })
  })

  it('reports no redirect target when redirect_uri is absent or malformed', () => {
    expect(parseAuthorizeRequest('?client_id=abc&sig=x')?.redirect).toBeNull()
    expect(
      parseAuthorizeRequest('?client_id=abc&redirect_uri=%20nope&sig=x')
        ?.redirect,
    ).toBeNull()
  })

  it('is widenable unless the request demands a fresh sign-in', () => {
    expect(parseAuthorizeRequest(SIGNED)?.widenable).toBe(true)
    expect(
      parseAuthorizeRequest(`${SIGNED}&prompt=login+consent`)?.widenable,
    ).toBe(false)
    expect(parseAuthorizeRequest(`${SIGNED}&max_age=60`)?.widenable).toBe(false)
  })

  it('returns null for a query that is not an authorization redirect', () => {
    expect(parseAuthorizeRequest('?client_id=abc')).toBeNull()
  })
})
