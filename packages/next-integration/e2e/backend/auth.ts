import {
  previewAudience,
  PREVIEW_TOKEN_PATH,
  PREVIEW_TOKEN_TYPE,
} from '@rblocks/core/preview'
import { importJWK, SignJWT } from 'jose'
import { http, HttpResponse } from 'msw/http'

import type { BackendContext } from './operations'

import { signingKey } from '../signing-key'
import { backend, draftToken, serviceToken, site, user } from './constants'

const publicKey = {
  kty: signingKey.kty,
  crv: signingKey.crv,
  x: signingKey.x,
  kid: signingKey.kid,
  alg: signingKey.alg,
}

export async function previewToken(
  overrides: { expiresIn?: number; site?: string } = {},
) {
  return new SignJWT({})
    .setProtectedHeader({
      alg: 'EdDSA',
      kid: signingKey.kid,
      typ: PREVIEW_TOKEN_TYPE,
    })
    .setSubject(user)
    .setIssuer(`${backend}/api/auth`)
    .setAudience(previewAudience(overrides.site ?? site))
    .setIssuedAt()
    .setExpirationTime(
      Math.floor(Date.now() / 1000) + (overrides.expiresIn ?? 900),
    )
    .sign(await importJWK(signingKey, 'EdDSA'))
}

export function authHandlers(fixture: BackendContext) {
  return [
    http.get(`${backend}/api/auth/jwks`, () =>
      HttpResponse.json({ keys: [publicKey] }),
    ),
    http.post(`${backend}/api/auth/oauth2/token`, async ({ request }) =>
      HttpResponse.json({
        access_token:
          new URLSearchParams(await request.text()).get('scope') ===
          'content:read'
            ? draftToken
            : serviceToken,
        token_type: 'Bearer',
        expires_in: 3600,
      }),
    ),
    http.post<never, { site: string }>(
      `${backend}/api/auth${PREVIEW_TOKEN_PATH}`,
      async ({ request }) => {
        if (!fixture.state.signedIn)
          return new HttpResponse(null, { status: 401 })
        const body = await request.json()
        if (body.site !== site) return new HttpResponse(null, { status: 403 })
        const token = await previewToken()
        fixture.renewals.push({ site: body.site, token })
        return HttpResponse.json({ token })
      },
    ),
  ]
}
