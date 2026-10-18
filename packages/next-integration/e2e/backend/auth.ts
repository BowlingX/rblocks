import { importJWK, SignJWT } from 'jose'
import { http, HttpResponse } from 'next/experimental/testmode/playwright/msw'

import type { BackendContext } from './operations'

import { signingKey } from '../signing-key'
import { backend, serviceToken, site, user } from './constants'
import { backendQuery } from './graphql'

const publicKey = {
  kty: signingKey.kty,
  crv: signingKey.crv,
  x: signingKey.x,
  kid: signingKey.kid,
  alg: signingKey.alg,
}

export async function previewToken(
  overrides: { expiresIn?: number; audience?: string; subject?: string } = {},
) {
  return new SignJWT({
    purpose: 'rblocks-preview',
    sid: 'editor-session',
    site,
  })
    .setProtectedHeader({
      alg: 'EdDSA',
      kid: signingKey.kid,
      typ: 'rblocks-preview+jwt',
    })
    .setSubject(overrides.subject ?? user)
    .setIssuer(`${backend}/api/auth`)
    .setAudience(overrides.audience ?? site)
    .setIssuedAt()
    .setExpirationTime(
      Math.floor(Date.now() / 1000) + (overrides.expiresIn ?? 900),
    )
    .sign(await importJWK(signingKey, 'EdDSA'))
}

export function entry(
  token: string,
  next: string,
  options: Record<string, string> = {},
) {
  return `/api/rblocks/preview?${new URLSearchParams({ accessToken: token, next, ...options })}`
}

export function authHandlers(fixture: BackendContext) {
  return [
    http.get(`${backend}/api/auth/jwks`, () =>
      HttpResponse.json({ keys: [publicKey] }),
    ),
    http.post(`${backend}/api/auth/oauth2/token`, () =>
      HttpResponse.json({
        access_token: serviceToken,
        token_type: 'Bearer',
        expires_in: 3600,
      }),
    ),
    http.post<never, { site: string }>(
      `${backend}/api/auth/preview-token`,
      async ({ request }) => {
        if (!fixture.state.signedIn || fixture.state.revoked)
          return new HttpResponse(null, { status: 401 })
        const body = await request.json()
        if (body.site !== site) return new HttpResponse(null, { status: 403 })
        const token = await previewToken()
        fixture.renewals.push({ site: body.site, token })
        return HttpResponse.json({ token })
      },
    ),
    backendQuery(fixture, 'PreviewAccess', false, () => ({
      currentUserId: user,
      currentUserPermissions: fixture.state.revoked ? [] : ['content_read'],
    })),
  ]
}
