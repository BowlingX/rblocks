import { createRemoteJWKSet, jwtVerify } from 'jose'

import { executeGraphQL } from '#cms/execute-graphql.js'

import {
  PreviewAccessError,
  PREVIEW_TOKEN_TYPE,
  previewClaimsSchema,
  type PreviewAuthorizer,
} from '../index.js'
import { PreviewAccessQuery } from '../operations.js'

/** Checks the signed token and the backend's current session/permission state. */
export function createPreviewAuthorizer({
  authUrl,
  issuer,
  siteUrl,
  graphqlUrl,
}: {
  authUrl: string
  issuer: string
  siteUrl: string
  graphqlUrl: string
}): PreviewAuthorizer {
  const site = new URL(siteUrl).origin
  const jwks = createRemoteJWKSet(
    new URL(`${authUrl.replace(/\/+$/u, '')}/jwks`),
  )
  return async (accessToken) => {
    let claims
    try {
      const { payload } = await jwtVerify(accessToken, jwks, {
        issuer,
        audience: site,
        typ: PREVIEW_TOKEN_TYPE,
        requiredClaims: ['sub', 'iat', 'exp'],
      })
      claims = previewClaimsSchema.parse(payload)
      if (claims.site !== site) throw new PreviewAccessError()
    } catch {
      throw new PreviewAccessError()
    }
    const access = await executeGraphQL(
      PreviewAccessQuery,
      {},
      {
        endpoint: graphqlUrl,
        authToken: accessToken,
        fetchInit: { cache: 'no-store' },
      },
    ).catch(() => {
      throw new PreviewAccessError()
    })
    if (
      access.currentUserId !== claims.sub ||
      !access.currentUserPermissions?.includes('content_read')
    ) {
      throw new PreviewAccessError()
    }
    return { kind: 'editor', subject: claims.sub, site, expiresAt: claims.exp }
  }
}
